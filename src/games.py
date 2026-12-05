"""Regras orientadas a objetos dos jogos, executadas no navegador pelo Pyodide."""

import json


class Game:
    def __init__(self, state):
        self.state = state

    def apply_move(self, move):
        raise NotImplementedError

    def ensure_active(self):
        if self.state["winner"] is not None or self.state.get("draw", False):
            raise ValueError("A partida terminou. Reinicie para jogar novamente.")


class TicTacToe(Game):
    def __init__(self, state=None, starting_player="X"):
        if state is None:
            state = {
                "kind": "tic-tac-toe",
                "board": [None] * 9,
                "current_player": starting_player,
                "starting_player": starting_player,
                "winner": None,
                "draw": False,
                "winning_line": None,
            }
        super().__init__(state)

    def apply_move(self, move):
        self.ensure_active()
        index = move.get("index")
        if not isinstance(index, int) or isinstance(index, bool) or not 0 <= index < 9:
            raise ValueError("Jogada inválida.")
        if self.state["board"][index] is not None:
            raise ValueError("Essa casa já está ocupada.")

        player = self.state["current_player"]
        self.state["board"][index] = player
        winning_lines = (
            (0, 1, 2), (3, 4, 5), (6, 7, 8),
            (0, 3, 6), (1, 4, 7), (2, 5, 8),
            (0, 4, 8), (2, 4, 6),
        )
        winning_line = next(
            (line for line in winning_lines if all(self.state["board"][cell] == player for cell in line)),
            None,
        )
        if winning_line:
            self.state["winner"] = player
            self.state["winning_line"] = list(winning_line)
        elif all(cell is not None for cell in self.state["board"]):
            self.state["draw"] = True
        else:
            self.state["current_player"] = "O" if player == "X" else "X"
        return self.state


class DotsAndBoxes(Game):
    def __init__(self, state=None, size=3, starting_player="X"):
        if state is None:
            if not isinstance(size, int) or isinstance(size, bool) or not 3 <= size <= 7:
                raise ValueError("O tabuleiro deve ter entre 3×3 e 7×7 quadros (4×4 a 8×8 pontos).")
            rows = size
            columns = size
            state = {
                "kind": "dots-and-boxes",
                "rows": rows,
                "columns": columns,
                "horizontal": [[False] * columns for _ in range(rows + 1)],
                "vertical": [[False] * (columns + 1) for _ in range(rows)],
                "owners": [[None] * columns for _ in range(rows)],
                "current_player": starting_player,
                "starting_player": starting_player,
                "winner": None,
            }
        super().__init__(state)

    def apply_move(self, move):
        self.ensure_active()
        orientation = move.get("orientation")
        row = move.get("row")
        column = move.get("column")
        rows = self.state["rows"]
        columns = self.state["columns"]
        if not isinstance(row, int) or isinstance(row, bool) or not isinstance(column, int) or isinstance(column, bool):
            raise ValueError("Jogada inválida.")

        if orientation == "h":
            if not 0 <= row <= rows or not 0 <= column < columns:
                raise ValueError("Traço fora do tabuleiro.")
            edge = self.state["horizontal"][row]
        elif orientation == "v":
            if not 0 <= row < rows or not 0 <= column <= columns:
                raise ValueError("Traço fora do tabuleiro.")
            edge = self.state["vertical"][row]
        else:
            raise ValueError("Orientação de traço inválida.")

        if edge[column]:
            raise ValueError("Esse traço já foi feito.")

        edge[column] = True
        player = self.state["current_player"]
        adjacent_boxes = []
        if orientation == "h":
            if row > 0:
                adjacent_boxes.append((row - 1, column))
            if row < rows:
                adjacent_boxes.append((row, column))
        else:
            if column > 0:
                adjacent_boxes.append((row, column - 1))
            if column < columns:
                adjacent_boxes.append((row, column))

        completed = []
        for box_row, box_column in adjacent_boxes:
            if self.state["owners"][box_row][box_column] is not None:
                continue
            is_complete = (
                self.state["horizontal"][box_row][box_column]
                and self.state["horizontal"][box_row + 1][box_column]
                and self.state["vertical"][box_row][box_column]
                and self.state["vertical"][box_row][box_column + 1]
            )
            if is_complete:
                self.state["owners"][box_row][box_column] = player
                completed.append((box_row, box_column))

        if all(owner is not None for row_owners in self.state["owners"] for owner in row_owners):
            scores = {
                mark: sum(owner == mark for row_owners in self.state["owners"] for owner in row_owners)
                for mark in ("X", "O")
            }
            self.state["winner"] = "X" if scores["X"] > scores["O"] else "O" if scores["O"] > scores["X"] else "draw"
        elif not completed:
            self.state["current_player"] = "O" if player == "X" else "X"
        return self.state


def _game_from_state(state):
    if state["kind"] == "tic-tac-toe":
        return TicTacToe(state)
    if state["kind"] == "dots-and-boxes":
        return DotsAndBoxes(state)
    raise ValueError("Jogo desconhecido.")


def create_game(kind, size=3, starting_player="X"):
    if starting_player not in ("X", "O"):
        raise ValueError("Jogador inicial inválido.")
    if kind == "tic-tac-toe":
        return TicTacToe(starting_player=starting_player).state
    if kind == "dots-and-boxes":
        return DotsAndBoxes(size=size, starting_player=starting_player).state
    raise ValueError("Jogo desconhecido.")


def apply_move(state, move):
    return _game_from_state(state).apply_move(move)


def create_game_json(kind, size=3, starting_player="X"):
    return json.dumps(create_game(kind, size, starting_player))


def apply_move_json(state_json, move_json):
    state = json.loads(state_json)
    move = json.loads(move_json)
    return json.dumps(apply_move(state, move))

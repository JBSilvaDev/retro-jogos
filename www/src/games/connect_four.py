"""Regras do Lig 4 (Conecte 4)."""

from .base import Game


class ConnectFour(Game):
    """Implementação do Lig 4 (grade 6 linhas x 7 colunas)."""

    ROWS = 6
    COLUMNS = 7

    def __init__(self, state=None, starting_player="X"):
        if state is None:
            state = {
                "kind": "connect-four",
                "rows": self.ROWS,
                "columns": self.COLUMNS,
                "board": [[None for _ in range(self.COLUMNS)] for _ in range(self.ROWS)],
                "current_player": starting_player,
                "starting_player": starting_player,
                "winner": None,
                "draw": False,
                "winning_line": None,
                "last_move": None,
            }
        super().__init__(state)

    def apply_move(self, move):
        self.ensure_active()
        column = move.get("column")
        if not isinstance(column, int) or isinstance(column, bool) or not 0 <= column < self.COLUMNS:
            raise ValueError("Coluna inválida.")

        board = self.state["board"]
        # Encontra a posição mais baixa livre na coluna
        target_row = -1
        for r in range(self.ROWS - 1, -1, -1):
            if board[r][column] is None:
                target_row = r
                break

        if target_row == -1:
            raise ValueError("Essa coluna já está cheia.")

        player = self.state["current_player"]
        board[target_row][column] = player
        self.state["last_move"] = {"row": target_row, "column": column, "player": player}

        # Verifica se houve conexão de 4 fichas
        winning_line = self._check_winner(target_row, column, player)
        if winning_line:
            self.state["winner"] = player
            self.state["winning_line"] = winning_line
        elif self._is_board_full():
            self.state["draw"] = True
        else:
            self.state["current_player"] = "O" if player == "X" else "X"

        return self.state

    def _check_winner(self, r, c, player):
        board = self.state["board"]
        directions = [
            (0, 1),   # Horizontal
            (1, 0),   # Vertical
            (1, 1),   # Diagonal principal (\)
            (1, -1),  # Diagonal secundária (/)
        ]

        for dr, dc in directions:
            cells = [[r, c]]
            # Sentido positivo
            step = 1
            while True:
                nr, nc = r + dr * step, c + dc * step
                if 0 <= nr < self.ROWS and 0 <= nc < self.COLUMNS and board[nr][nc] == player:
                    cells.append([nr, nc])
                    step += 1
                else:
                    break
            # Sentido negativo
            step = 1
            while True:
                nr, nc = r - dr * step, c - dc * step
                if 0 <= nr < self.ROWS and 0 <= nc < self.COLUMNS and board[nr][nc] == player:
                    cells.append([nr, nc])
                    step += 1
                else:
                    break

            if len(cells) >= 4:
                return cells

        return None

    def _is_board_full(self):
        return all(self.state["board"][0][c] is not None for c in range(self.COLUMNS))

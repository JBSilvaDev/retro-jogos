"""Regras do Jogo da velha."""

from .base import Game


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

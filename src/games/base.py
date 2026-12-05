"""Comportamento compartilhado entre jogos."""


class Game:
    def __init__(self, state):
        self.state = state

    def apply_move(self, move):
        raise NotImplementedError

    def ensure_active(self):
        if self.state["winner"] is not None or self.state.get("draw", False):
            raise ValueError("A partida terminou. Reinicie para jogar novamente.")

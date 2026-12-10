"""Regras do jogo Corrida das Casas."""

import random

from .base import Game


SPECIAL_SPACES = {
    4: {"type": "advance", "value": 3, "label": "Avance 3 casas"},
    8: {"type": "back", "value": 3, "label": "Volte 3 casas"},
    12: {"type": "skip", "value": 1, "label": "Fique uma rodada sem jogar"},
    16: {"type": "reroll", "value": 0, "label": "Jogue novamente"},
    20: {"type": "return-to-house", "value": 9, "label": "Volte para a casa 9"},
    24: {"type": "return-to-start", "value": 1, "label": "Volte ao início"},
    28: {"type": "advance", "value": 5, "label": "Avance 5 casas"},
    32: {"type": "back", "value": 5, "label": "Volte 5 casas"},
    36: {"type": "skip", "value": 1, "label": "Fique uma rodada sem jogar"},
    40: {"type": "reroll", "value": 0, "label": "Jogue novamente"},
    44: {"type": "return-to-house", "value": 30, "label": "Volte para a casa 30"},
    47: {"type": "back", "value": 4, "label": "Volte 4 casas"},
    48: {"type": "advance", "value": 2, "label": "Avance 2 casas"},
}


class BoardRace(Game):
    def __init__(self, state=None, starting_player="X"):
        if state is None:
            state = {
                "kind": "board-race",
                "finish": 50,
                "positions": {"X": 1, "O": 1},
                "skip_turns": {"X": 0, "O": 0},
                "special_spaces": {str(space): effect.copy() for space, effect in SPECIAL_SPACES.items()},
                "current_player": starting_player,
                "starting_player": starting_player,
                "last_roll": None,
                "last_event": "",
                "winner": None,
                "draw": False,
            }
        super().__init__(state)

    def apply_move(self, move):
        self.ensure_active()
        if move.get("action") != "roll":
            raise ValueError("Role o dado para jogar.")

        player = self.state["current_player"]
        if self.state["skip_turns"][player]:
            self.state["skip_turns"][player] -= 1
            self.state["last_roll"] = None
            self.state["last_event"] = f"{player} perdeu a vez."
            self.state["current_player"] = self._other_player(player)
            return self.state

        roll = random.randint(1, 6)
        position = min(self.state["finish"], self.state["positions"][player] + roll)
        self.state["positions"][player] = position
        self.state["last_roll"] = roll
        self.state["last_event"] = f"{player} tirou {roll} e avançou para a casa {position}."

        if position == self.state["finish"]:
            self._finish(player)
            self.state["last_event"] = f"{player} tirou {roll} e chegou à casa final!"
            return self.state

        effect = self.state["special_spaces"].get(str(position))
        extra_roll = False
        if effect:
            position, extra_roll = self._apply_effect(player, position, effect)
            self.state["positions"][player] = position

        if position == self.state["finish"]:
            self._finish(player)
            self.state["last_event"] = f"{player} tirou {roll}, avançou até a casa final e venceu!"
        elif not extra_roll:
            self.state["current_player"] = self._other_player(player)
        return self.state

    def _apply_effect(self, player, position, effect):
        effect_type = effect["type"]
        value = effect["value"]
        if effect_type == "advance":
            destination = min(self.state["finish"], position + value)
            self.state["last_event"] = f"{player} caiu na casa {position}: avance {value} casas até a {destination}."
            return destination, False
        if effect_type == "back":
            destination = max(1, position - value)
            self.state["last_event"] = f"{player} caiu na casa {position}: volte {value} casas até a {destination}."
            return destination, False
        if effect_type == "skip":
            self.state["skip_turns"][player] += value
            self.state["last_event"] = f"{player} caiu na casa {position}: perderá a próxima vez."
            return position, False
        if effect_type == "reroll":
            self.state["last_event"] = f"{player} caiu na casa {position}: jogue novamente!"
            return position, True
        if effect_type == "return-to-start":
            self.state["last_event"] = f"{player} caiu na casa {position}: voltou ao início."
            return 1, False
        if effect_type == "return-to-house":
            self.state["last_event"] = f"{player} caiu na casa {position}: voltou para a casa {value}."
            return value, False
        raise ValueError("Efeito de casa inválido.")

    def _finish(self, player):
        self.state["winner"] = player
        self.state["current_player"] = player

    @staticmethod
    def _other_player(player):
        return "O" if player == "X" else "X"

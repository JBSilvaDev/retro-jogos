"""Regras do jogo da forca."""

import unicodedata

from .base import Game


def _canonicalize(value):
    decomposed = unicodedata.normalize("NFD", value.casefold())
    return "".join(char for char in decomposed if not unicodedata.combining(char)).upper()


def _normalize_word(value):
    if not isinstance(value, str):
        raise ValueError("Digite uma palavra.")
    word = unicodedata.normalize("NFC", value.strip()).upper()
    if not 3 <= len(word) <= 32 or not word.isalpha():
        raise ValueError("A palavra deve ter de 3 a 32 letras, sem espaços ou números.")
    return word


def _normalize_letter(value):
    if not isinstance(value, str):
        raise ValueError("Digite uma letra.")
    letter = unicodedata.normalize("NFC", value.strip()).upper()
    canonical = _canonicalize(letter) if len(letter) == 1 else ""
    if len(canonical) != 1 or not canonical.isalpha():
        raise ValueError("Digite apenas uma letra.")
    return canonical


class Hangman(Game):
    def __init__(self, state=None, starting_player="X"):
        if state is None:
            guesser = "O" if starting_player == "X" else "X"
            state = {
                "kind": "hangman",
                "phase": "setting-word",
                "word": None,
                "guessed_letters": [],
                "mistakes": 0,
                "max_mistakes": 6,
                "current_player": starting_player,
                "starting_player": starting_player,
                "word_setter": starting_player,
                "guesser": guesser,
                "winner": None,
                "draw": False,
            }
        super().__init__(state)

    def apply_move(self, move):
        self.ensure_active()
        action = move.get("action")

        if self.state["phase"] == "setting-word":
            if action != "set-word":
                raise ValueError("Escolha uma palavra antes de iniciar os palpites.")
            self.state["word"] = _normalize_word(move.get("word"))
            self.state["phase"] = "passing-device"
            self.state["current_player"] = self.state["guesser"]
            return self.state

        if self.state["phase"] == "passing-device":
            if action != "start-guessing":
                raise ValueError("Passe o dispositivo para o outro jogador antes de começar.")
            self.state["phase"] = "guessing"
            self.state["current_player"] = self.state["guesser"]
            return self.state

        if self.state["phase"] != "guessing":
            raise ValueError("Fase de jogo inválida.")

        if action == "guess-letter":
            self._guess_letter(move.get("letter"))
        elif action == "guess-word":
            self._guess_word(move.get("word"))
        else:
            raise ValueError("Palpite inválido.")
        return self.state

    def _guess_letter(self, value):
        letter = _normalize_letter(value)
        if letter in self.state["guessed_letters"]:
            raise ValueError("Essa letra já foi tentada.")

        self.state["guessed_letters"].append(letter)
        word_letters = [_canonicalize(char) for char in self.state["word"]]
        if letter in word_letters:
            if all(char in self.state["guessed_letters"] for char in word_letters):
                self._finish(self.state["guesser"])
            return

        self.state["mistakes"] += 1
        if self.state["mistakes"] >= self.state["max_mistakes"]:
            self._finish(self.state["word_setter"])

    def _guess_word(self, value):
        guess = _normalize_word(value)
        if _canonicalize(guess) == _canonicalize(self.state["word"]):
            self._finish(self.state["guesser"])
            return

        self.state["mistakes"] = self.state["max_mistakes"]
        self._finish(self.state["word_setter"])

    def _finish(self, winner):
        self.state["winner"] = winner
        self.state["current_player"] = winner
        self.state["phase"] = "finished"

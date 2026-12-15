"""Interface pública e fábrica dos jogos disponíveis."""

import json

from .dots_and_boxes import DotsAndBoxes
from .board_race import BoardRace
from .chess import Chess
from .checkers import Checkers
from .connect_four import ConnectFour
from .hangman import Hangman
from .tic_tac_toe import TicTacToe


def create_game(kind, size=3, starting_player="X"):
    if starting_player not in ("X", "O"):
        raise ValueError("Jogador inicial inválido.")
    if kind == "tic-tac-toe":
        return TicTacToe(starting_player=starting_player).state
    if kind == "dots-and-boxes":
        return DotsAndBoxes(size=size, starting_player=starting_player).state
    if kind == "hangman":
        return Hangman(starting_player=starting_player).state
    if kind == "board-race":
        return BoardRace(starting_player=starting_player).state
    if kind == "chess":
        return Chess(starting_player=starting_player).state
    if kind == "checkers":
        return Checkers(starting_player=starting_player).state
    if kind == "connect-four":
        return ConnectFour(starting_player=starting_player).state
    raise ValueError("Jogo desconhecido.")


def apply_move(state, move):
    if state["kind"] == "tic-tac-toe":
        game = TicTacToe(state)
    elif state["kind"] == "dots-and-boxes":
        game = DotsAndBoxes(state)
    elif state["kind"] == "hangman":
        game = Hangman(state)
    elif state["kind"] == "board-race":
        game = BoardRace(state)
    elif state["kind"] == "chess":
        game = Chess(state)
    elif state["kind"] == "checkers":
        game = Checkers(state)
    elif state["kind"] == "connect-four":
        game = ConnectFour(state)
    else:
        raise ValueError("Jogo desconhecido.")
    return game.apply_move(move)


def create_game_json(kind, size=3, starting_player="X"):
    return json.dumps(create_game(kind, size, starting_player))


def apply_move_json(state_json, move_json):
    state = json.loads(state_json)
    move = json.loads(move_json)
    return json.dumps(apply_move(state, move))

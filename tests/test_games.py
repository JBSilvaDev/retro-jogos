import copy
import unittest
from unittest.mock import patch

from src.games import apply_move, create_game


class TicTacToeTests(unittest.TestCase):
    def test_winner_is_detected_and_game_stops(self):
        state = create_game("tic-tac-toe")
        for index in (0, 3, 1, 4, 2):
            state = apply_move(state, {"index": index})
        self.assertEqual(state["winner"], "X")
        self.assertEqual(state["winning_line"], [0, 1, 2])
        with self.assertRaises(ValueError):
            apply_move(state, {"index": 8})

    def test_invalid_moves_do_not_mutate_state(self):
        state = create_game("tic-tac-toe")
        apply_move(state, {"index": 0})
        original = copy.deepcopy(state)
        with self.assertRaises(ValueError):
            apply_move(state, {"index": 0})
        self.assertEqual(state, original)

    def test_full_board_is_a_draw(self):
        state = create_game("tic-tac-toe")
        for index in (0, 1, 2, 4, 3, 5, 7, 6, 8):
            state = apply_move(state, {"index": index})
        self.assertTrue(state["draw"])
        self.assertIsNone(state["winner"])

    def test_selected_player_starts_the_round(self):
        state = create_game("tic-tac-toe", starting_player="O")
        self.assertEqual(state["starting_player"], "O")
        self.assertEqual(state["current_player"], "O")


class DotsAndBoxesTests(unittest.TestCase):
    def test_board_can_be_created_with_eight_points_per_side(self):
        state = create_game("dots-and-boxes", size=7)
        self.assertEqual(len(state["owners"]), 7)
        self.assertEqual(len(state["owners"][0]), 7)
        self.assertEqual(len(state["horizontal"]), 8)
        self.assertEqual(len(state["vertical"][0]), 8)

    def test_board_size_cannot_exceed_eight_points_per_side(self):
        with self.assertRaisesRegex(ValueError, "8×8 pontos"):
            create_game("dots-and-boxes", size=8)

    def test_completed_box_awards_point_and_keeps_turn(self):
        state = create_game("dots-and-boxes")
        moves = (
            ("h", 0, 0), ("v", 0, 0), ("h", 1, 0),
        )
        for orientation, row, column in moves:
            state = apply_move(state, {"orientation": orientation, "row": row, "column": column})
        self.assertEqual(state["current_player"], "O")
        state = apply_move(state, {"orientation": "v", "row": 0, "column": 1})
        self.assertEqual(state["owners"][0][0], "O")
        self.assertEqual(state["current_player"], "O")

    def test_duplicate_edge_is_rejected(self):
        state = create_game("dots-and-boxes")
        state = apply_move(state, {"orientation": "h", "row": 0, "column": 0})
        with self.assertRaises(ValueError):
            apply_move(state, {"orientation": "h", "row": 0, "column": 0})


class HangmanTests(unittest.TestCase):
    def start_guessing(self, word, starting_player="X"):
        state = create_game("hangman", starting_player=starting_player)
        state = apply_move(state, {"action": "set-word", "word": word})
        state = apply_move(state, {"action": "start-guessing"})
        return state

    def test_roles_alternate_and_accented_letters_match(self):
        state = self.start_guessing("Árvore", starting_player="O")
        self.assertEqual(state["word_setter"], "O")
        self.assertEqual(state["guesser"], "X")
        state = apply_move(state, {"action": "guess-letter", "letter": "a"})
        self.assertEqual(state["mistakes"], 0)
        self.assertIn("A", state["guessed_letters"])

    def test_minimum_word_length_is_three_letters(self):
        state = create_game("hangman")
        state = apply_move(state, {"action": "set-word", "word": "sol"})
        self.assertEqual(state["word"], "SOL")

        state = create_game("hangman")
        with self.assertRaisesRegex(ValueError, "3 a 32 letras"):
            apply_move(state, {"action": "set-word", "word": "oi"})
        self.assertIsNone(state["word"])

    def test_correct_word_guess_ignores_accents(self):
        state = self.start_guessing("água")
        state = apply_move(state, {"action": "guess-word", "word": "agua"})
        self.assertEqual(state["winner"], "O")
        self.assertEqual(state["phase"], "finished")

    def test_wrong_full_word_finishes_with_all_body_parts(self):
        state = self.start_guessing("casa")
        state = apply_move(state, {"action": "guess-word", "word": "caso"})
        self.assertEqual(state["mistakes"], state["max_mistakes"])
        self.assertEqual(state["winner"], "X")
        self.assertEqual(state["phase"], "finished")

    def test_six_wrong_letters_award_win_to_word_setter(self):
        state = self.start_guessing("jazz")
        for letter in "BCDEFG":
            state = apply_move(state, {"action": "guess-letter", "letter": letter})
        self.assertEqual(state["mistakes"], 6)
        self.assertEqual(state["winner"], "X")

    def test_duplicate_letter_is_rejected_without_extra_mistake(self):
        state = self.start_guessing("banana")
        state = apply_move(state, {"action": "guess-letter", "letter": "c"})
        with self.assertRaisesRegex(ValueError, "já foi tentada"):
            apply_move(state, {"action": "guess-letter", "letter": "C"})
        self.assertEqual(state["mistakes"], 1)


class BoardRaceTests(unittest.TestCase):
    def test_special_space_applies_one_effect_without_chaining(self):
        state = create_game("board-race")
        with patch("src.games.board_race.random.randint", return_value=3):
            state = apply_move(state, {"action": "roll"})
        self.assertEqual(state["positions"]["X"], 7)
        self.assertEqual(state["current_player"], "O")
        self.assertIn("avance 3 casas", state["last_event"])

    def test_extra_roll_keeps_the_same_player(self):
        state = create_game("board-race")
        state["positions"]["X"] = 13
        with patch("src.games.board_race.random.randint", return_value=3):
            state = apply_move(state, {"action": "roll"})
        self.assertEqual(state["positions"]["X"], 16)
        self.assertEqual(state["current_player"], "X")

    def test_skipped_turn_is_consumed_without_rolling(self):
        state = create_game("board-race")
        state["skip_turns"]["X"] = 1
        with patch("src.games.board_race.random.randint") as roll:
            state = apply_move(state, {"action": "roll"})
        roll.assert_not_called()
        self.assertEqual(state["skip_turns"]["X"], 0)
        self.assertIsNone(state["last_roll"])
        self.assertEqual(state["current_player"], "O")

    def test_reaching_final_space_wins(self):
        state = create_game("board-race")
        state["positions"]["X"] = 48
        with patch("src.games.board_race.random.randint", return_value=6):
            state = apply_move(state, {"action": "roll"})
        self.assertEqual(state["positions"]["X"], 50)
        self.assertEqual(state["winner"], "X")


class ChessTests(unittest.TestCase):
    def test_initial_state_setup(self):
        state = create_game("chess")
        self.assertEqual(state["kind"], "chess")
        self.assertEqual(state["current_player"], "X")
        self.assertEqual(state["board"][7][4], "K")
        self.assertEqual(state["board"][0][4], "k")
        self.assertFalse(state["in_check"])
        self.assertIsNone(state["winner"])

    def test_pawn_opening_and_capture(self):
        state = create_game("chess")
        # e2 to e4 (row 6 col 4 to row 4 col 4)
        state = apply_move(state, {"from": [6, 4], "to": [4, 4]})
        self.assertEqual(state["board"][4][4], "P")
        self.assertIsNone(state["board"][6][4])
        self.assertEqual(state["current_player"], "O")

        # d7 to d5 (row 1 col 3 to row 3 col 3)
        state = apply_move(state, {"from": [1, 3], "to": [3, 3]})
        self.assertEqual(state["board"][3][3], "p")

        # e4 captures d5 (row 4 col 4 to row 3 col 3)
        state = apply_move(state, {"from": [4, 4], "to": [3, 3]})
        self.assertEqual(state["board"][3][3], "P")
        self.assertIn("p", state["captured"]["X"])

    def test_fools_mate(self):
        # 1. f3 e5 2. g4 Qh4#
        state = create_game("chess")
        state = apply_move(state, {"from": [6, 5], "to": [5, 5]})  # f3
        state = apply_move(state, {"from": [1, 4], "to": [3, 4]})  # e5
        state = apply_move(state, {"from": [6, 6], "to": [4, 6]})  # g4
        state = apply_move(state, {"from": [0, 3], "to": [4, 7]})  # Qh4#
        self.assertEqual(state["winner"], "O")
        self.assertTrue(state["in_check"])
        self.assertIn("Xeque-mate", state["last_event"])

    def test_castling(self):
        state = create_game("chess")
        # Clear path for white kingside castling
        state["board"][7][5] = None  # f1
        state["board"][7][6] = None  # g1
        # King e1 to g1 (7,4 to 7,6)
        state = apply_move(state, {"from": [7, 4], "to": [7, 6]})
        self.assertEqual(state["board"][7][6], "K")
        self.assertEqual(state["board"][7][5], "R")
        self.assertIsNone(state["board"][7][4])
        self.assertIsNone(state["board"][7][7])

    def test_en_passant(self):
        state = create_game("chess")
        # White e2-e4, Black a7-a6
        state = apply_move(state, {"from": [6, 4], "to": [4, 4]})
        state = apply_move(state, {"from": [1, 0], "to": [2, 0]})
        # White e4-e5, Black d7-d5 (2 squares next to e5)
        state = apply_move(state, {"from": [4, 4], "to": [3, 4]})
        state = apply_move(state, {"from": [1, 3], "to": [3, 3]})
        self.assertEqual(state["en_passant"], [2, 3])
        # White captures en passant (3,4 to 2,3)
        state = apply_move(state, {"from": [3, 4], "to": [2, 3]})
        self.assertEqual(state["board"][2][3], "P")
        self.assertIsNone(state["board"][3][3])
        self.assertIn("p", state["captured"]["X"])

    def test_pawn_promotion(self):
        state = create_game("chess")
        state["board"][1][0] = "P"
        state["board"][0][0] = None
        # White moves a7 to a8 with queen promotion
        state = apply_move(state, {"from": [1, 0], "to": [0, 0], "promotion": "Q"})
        self.assertEqual(state["board"][0][0], "Q")
        self.assertIsNone(state["board"][1][0])


class ConnectFourTests(unittest.TestCase):
    def test_chip_drops_to_bottom(self):
        state = create_game("connect-four")
        self.assertEqual(state["rows"], 6)
        self.assertEqual(state["cols"], 7)
        state = apply_move(state, {"column": 3})
        # Lowest row is row 5
        self.assertEqual(state["board"][5][3], "X")
        self.assertEqual(state["current_player"], "O")
        # Next move in same column lands on row 4
        state = apply_move(state, {"column": 3})
        self.assertEqual(state["board"][4][3], "O")
        self.assertEqual(state["current_player"], "X")

    def test_horizontal_win(self):
        state = create_game("connect-four")
        # X: 0, O: 0, X: 1, O: 1, X: 2, O: 2, X: 3 -> X wins horizontally at row 5
        for col in (0, 0, 1, 1, 2, 2, 3):
            state = apply_move(state, {"column": col})
        self.assertEqual(state["winner"], "X")
        self.assertEqual(len(state["winning_cells"]), 4)
        self.assertIn([5, 0], state["winning_cells"])
        self.assertIn([5, 3], state["winning_cells"])
        with self.assertRaises(ValueError):
            apply_move(state, {"column": 4})

    def test_vertical_win(self):
        state = create_game("connect-four")
        # X: 2, O: 3, X: 2, O: 3, X: 2, O: 3, X: 2 -> X wins vertically at col 2
        for col in (2, 3, 2, 3, 2, 3, 2):
            state = apply_move(state, {"column": col})
        self.assertEqual(state["winner"], "X")
        self.assertEqual(len(state["winning_cells"]), 4)
        self.assertIn([5, 2], state["winning_cells"])
        self.assertIn([2, 2], state["winning_cells"])

    def test_full_column_rejected(self):
        state = create_game("connect-four")
        for _ in range(6):
            state = apply_move(state, {"column": 0})
        with self.assertRaisesRegex(ValueError, "está cheia"):
            apply_move(state, {"column": 0})


class CheckersTests(unittest.TestCase):
    def test_initial_state(self):
        state = create_game("checkers")
        self.assertEqual(state["kind"], "checkers")
        self.assertEqual(state["current_player"], "X")
        self.assertIsNone(state["winner"])
        self.assertIsNone(state["loss_reason"])

    def test_win_by_elimination(self):
        state = create_game("checkers")
        # Clear board and set up 1 white piece capturing the only black piece
        state["board"] = [[None for _ in range(8)] for _ in range(8)]
        state["board"][4][3] = "w"  # White
        state["board"][3][4] = "b"  # Black
        state["current_player"] = "X"
        # White captures black: from [4,3] to [2,5] over [3,4]
        state = apply_move(state, {"from": [4, 3], "to": [2, 5]})
        self.assertEqual(state["winner"], "X")
        self.assertEqual(state["loss_reason"], "eliminated")
        self.assertIsNone(state["board"][3][4])

    def test_win_by_blocking_encurralado(self):
        state = create_game("checkers")
        # Set up a situation where Black has pieces, but has 0 legal moves
        state["board"] = [[None for _ in range(8)] for _ in range(8)]
        # Black piece at [0, 1] (top edge)
        state["board"][0][1] = "b"
        # White piece blocks black's only forward moves:
        # From [0,1], normal black piece moves down to [1,0] and [1,2]
        state["board"][1][0] = "w"
        state["board"][1][2] = "w"
        # Behind those white pieces, place other pieces so black cannot jump over them:
        state["board"][2][1] = "w"
        state["board"][2][3] = "w"
        # White moves a distant piece to pass the turn to Black:
        state["board"][6][1] = "w"
        state["current_player"] = "X"
        state = apply_move(state, {"from": [6, 1], "to": [5, 0]})
        # Black has no legal moves and is trapped/encurralado
        self.assertEqual(state["winner"], "X")
        self.assertEqual(state["loss_reason"], "blocked")
        self.assertIn("Bloqueio", state["last_event"])

    def test_risky_move_is_allowed_and_does_not_declare_defeat(self):
        state = create_game("checkers")
        # White makes standard opening move
        state = apply_move(state, {"from": [5, 0], "to": [4, 1]})
        self.assertEqual(state["current_player"], "O")
        self.assertIsNone(state["winner"])
        self.assertIsNone(state["loss_reason"])


if __name__ == "__main__":
    unittest.main()

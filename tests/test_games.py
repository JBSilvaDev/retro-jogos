import copy
import unittest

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


if __name__ == "__main__":
    unittest.main()

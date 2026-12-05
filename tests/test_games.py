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


if __name__ == "__main__":
    unittest.main()

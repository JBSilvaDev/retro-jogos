"""Motor do jogo de Damas (Checkers) para o Retro Jogos."""


def get_piece_owner(piece):
    if not piece:
        return None
    return "X" if piece.lower() == "w" else "O"


def is_king(piece):
    return piece in ("W", "B")


class Checkers:
    """Implementação completa de Damas (8x8) com captura múltipla e dama voadora."""

    def __init__(self, state=None, starting_player="X"):
        if state is not None:
            self.state = state
        else:
            self.state = self._create_initial_state(starting_player)

    def _create_initial_state(self, starting_player="X"):
        board = [[None for _ in range(8)] for _ in range(8)]
        for r in range(8):
            for c in range(8):
                if (r + c) % 2 == 1:
                    if r < 3:
                        board[r][c] = "b"
                    elif r > 4:
                        board[r][c] = "w"

        return {
            "kind": "checkers",
            "board": board,
            "current_player": starting_player,
            "winner": None,
            "draw": False,
            "draw_reason": None,
            "must_continue_from": None,
            "last_move": None,
            "last_event": None,
            "captured": {"X": 0, "O": 0},
            "loss_reason": None,
            "halfmove_clock": 0,
            "fullmove_number": 1,
        }

    def _other_player(self, player):
        return "O" if player == "X" else "X"

    def _in_bounds(self, r, c):
        return 0 <= r < 8 and 0 <= c < 8

    def get_captures_for_square(self, r, c):
        board = self.state["board"]
        piece = board[r][c]
        if not piece:
            return []

        player = get_piece_owner(piece)
        king = is_king(piece)
        captures = []
        directions = [(-1, -1), (-1, 1), (1, -1), (1, 1)]

        for dr, dc in directions:
            if not king:
                mr, mc = r + dr, c + dc
                jr, jc = r + 2 * dr, c + 2 * dc
                if (
                    self._in_bounds(jr, jc)
                    and board[mr][mc] is not None
                    and get_piece_owner(board[mr][mc]) != player
                    and board[jr][jc] is None
                ):
                    captures.append({
                        "from": [r, c],
                        "to": [jr, jc],
                        "captured": [mr, mc],
                    })
            else:
                nr, nc = r + dr, c + dc
                enemy_pos = None
                while self._in_bounds(nr, nc):
                    cell = board[nr][nc]
                    if cell is None:
                        if enemy_pos is not None:
                            captures.append({
                                "from": [r, c],
                                "to": [nr, nc],
                                "captured": enemy_pos,
                            })
                    else:
                        if get_piece_owner(cell) == player or enemy_pos is not None:
                            break
                        enemy_pos = [nr, nc]
                    nr += dr
                    nc += dc

        return captures

    def get_simple_moves_for_square(self, r, c):
        board = self.state["board"]
        piece = board[r][c]
        if not piece:
            return []

        player = get_piece_owner(piece)
        king = is_king(piece)
        moves = []

        if not king:
            dr = -1 if player == "X" else 1
            for dc in (-1, 1):
                nr, nc = r + dr, c + dc
                if self._in_bounds(nr, nc) and board[nr][nc] is None:
                    moves.append({"from": [r, c], "to": [nr, nc]})
        else:
            for dr, dc in [(-1, -1), (-1, 1), (1, -1), (1, 1)]:
                nr, nc = r + dr, c + dc
                while self._in_bounds(nr, nc) and board[nr][nc] is None:
                    moves.append({"from": [r, c], "to": [nr, nc]})
                    nr += dr
                    nc += dc

        return moves

    def get_legal_moves_for_square(self, r, c):
        piece = self.state["board"][r][c]
        if not piece:
            return []
        player = get_piece_owner(piece)
        if player != self.state["current_player"]:
            return []

        cont = self.state.get("must_continue_from")
        if cont is not None:
            if [r, c] != cont:
                return []
            return self.get_captures_for_square(r, c)

        return self.get_captures_for_square(r, c) + self.get_simple_moves_for_square(r, c)

    def _get_all_captures(self, player):
        captures = []
        board = self.state["board"]
        for r in range(8):
            for c in range(8):
                p = board[r][c]
                if p and get_piece_owner(p) == player:
                    captures.extend(self.get_captures_for_square(r, c))
        return captures

    def get_all_legal_moves(self, player):
        cont = self.state.get("must_continue_from")
        if cont is not None and player == self.state["current_player"]:
            return self.get_captures_for_square(cont[0], cont[1])

        captures = self._get_all_captures(player)
        if captures:
            return captures

        moves = []
        board = self.state["board"]
        for r in range(8):
            for c in range(8):
                p = board[r][c]
                if p and get_piece_owner(p) == player:
                    moves.extend(self.get_simple_moves_for_square(r, c))
        return moves

    def apply_move(self, move):
        if self.state["winner"] or self.state["draw"]:
            raise ValueError("A partida já foi encerrada.")

        player = self.state["current_player"]
        board = self.state["board"]

        if move.get("action") == "end-turn":
            cont = self.state.get("must_continue_from")
            if cont is None:
                raise ValueError("Não há captura em cadeia em andamento.")
            tr, tc = cont
            piece = board[tr][tc]
            self.state["must_continue_from"] = None
            promoted = False
            if piece == "w" and tr == 0:
                board[tr][tc] = "W"
                promoted = True
            elif piece == "b" and tr == 7:
                board[tr][tc] = "B"
                promoted = True
            if player == "O":
                self.state["fullmove_number"] += 1
            self.state["current_player"] = self._other_player(player)
            self.state["last_event"] = (
                f"Dama! Peça de {player} foi promovida." if promoted else None
            )
            self._update_status()
            return self.state

        from_pos = move.get("from")
        to_pos = move.get("to")
        if not from_pos or not to_pos:
            raise ValueError("Movimento inválido.")

        fr, fc = from_pos
        tr, tc = to_pos
        legal_moves = self.get_legal_moves_for_square(fr, fc)
        chosen = next((m for m in legal_moves if m["to"] == [tr, tc]), None)
        if chosen is None:
            raise ValueError("Movimento ilegal.")

        piece = board[fr][fc]
        board[fr][fc] = None
        board[tr][tc] = piece

        self.state["last_move"] = {"from": [fr, fc], "to": [tr, tc]}
        is_capture = "captured" in chosen

        if is_capture:
            cr, cc = chosen["captured"]
            board[cr][cc] = None
            self.state["captured"][player] += 1
            self.state["halfmove_clock"] = 0
        else:
            if not is_king(piece):
                self.state["halfmove_clock"] = 0
            else:
                self.state["halfmove_clock"] += 1

        # Verifica captura múltipla antes de promover ou passar a vez
        if is_capture:
            more_captures = self.get_captures_for_square(tr, tc)
            if more_captures:
                self.state["must_continue_from"] = [tr, tc]
                self.state["last_event"] = f"Captura! Jogador {player} pode capturar novamente."
                return self.state

        self.state["must_continue_from"] = None

        # Promoção para Dama ao finalizar o turno na última fileira
        promoted = False
        if piece == "w" and tr == 0:
            board[tr][tc] = "W"
            promoted = True
        elif piece == "b" and tr == 7:
            board[tr][tc] = "B"
            promoted = True

        if player == "O":
            self.state["fullmove_number"] += 1

        next_player = self._other_player(player)
        self.state["current_player"] = next_player

        if promoted:
            self.state["last_event"] = f"Dama! Peça de {player} foi promovida."
        elif is_capture:
            self.state["last_event"] = f"Peça capturada por {player}!"
        else:
            self.state["last_event"] = None

        self._update_status()
        return self.state

    def _update_status(self):
        player = self.state["current_player"]
        other = self._other_player(player)

        next_moves = self.get_all_legal_moves(player)
        if not next_moves:
            self.state["winner"] = other
            self.state["draw"] = False
            has_pieces = any(
                p is not None and get_piece_owner(p) == player
                for row in self.state["board"]
                for p in row
            )
            if has_pieces:
                self.state["loss_reason"] = "blocked"
                self.state["last_event"] = (
                    f"Bloqueio! Jogador {player} está encurralado sem lances legais. Vitória de {other}!"
                )
            else:
                self.state["loss_reason"] = "eliminated"
                self.state["last_event"] = f"Vitória! Jogador {other} venceu a partida."
            return

        if self.state["halfmove_clock"] >= 40:
            self.state["winner"] = None
            self.state["draw"] = True
            self.state["draw_reason"] = "40 lances sem captura ou avanço de pedra"
            self.state["last_event"] = "Empate pela regra dos 40 lances."

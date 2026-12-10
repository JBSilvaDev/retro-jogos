"""Regras completas do jogo de Xadrez."""

import copy

from .base import Game

# Peças brancas (Jogador X): P, N, B, R, Q, K
# Peças pretas (Jogador O): p, n, b, r, q, k
INITIAL_BOARD = [
    ["r", "n", "b", "q", "k", "b", "n", "r"],
    ["p", "p", "p", "p", "p", "p", "p", "p"],
    [None, None, None, None, None, None, None, None],
    [None, None, None, None, None, None, None, None],
    [None, None, None, None, None, None, None, None],
    [None, None, None, None, None, None, None, None],
    ["P", "P", "P", "P", "P", "P", "P", "P"],
    ["R", "N", "B", "Q", "K", "B", "N", "R"],
]

PIECE_NAMES = {
    "P": "Peão", "N": "Cavalo", "B": "Bispo", "R": "Torre", "Q": "Dama", "K": "Rei",
    "p": "Peão", "n": "Cavalo", "b": "Bispo", "r": "Torre", "q": "Dama", "k": "Rei",
}


def is_white_piece(piece):
    return piece is not None and piece.isupper()


def is_black_piece(piece):
    return piece is not None and piece.islower()


def get_piece_owner(piece):
    if not piece:
        return None
    return "X" if piece.isupper() else "O"


class Chess(Game):
    def __init__(self, state=None, starting_player="X"):
        if state is None:
            state = {
                "kind": "chess",
                "board": copy.deepcopy(INITIAL_BOARD),
                "current_player": starting_player,
                "starting_player": starting_player,
                "castling": {
                    "X": {"kingside": True, "queenside": True},
                    "O": {"kingside": True, "queenside": True},
                },
                "en_passant": None,  # [row, col] ou None
                "halfmove_clock": 0,
                "fullmove_number": 1,
                "in_check": False,
                "captured": {"X": [], "O": []},
                "last_move": None,
                "winner": None,
                "draw": False,
                "draw_reason": None,
                "last_event": "Partida iniciada.",
            }
        super().__init__(state)
        self._update_status()

    def _other_player(self, player):
        return "O" if player == "X" else "X"

    def apply_move(self, move):
        self.ensure_active()
        from_pos = move.get("from")
        to_pos = move.get("to")
        promotion = move.get("promotion", "Q").upper() if move.get("promotion") else "Q"

        if not from_pos or not to_pos or len(from_pos) != 2 or len(to_pos) != 2:
            raise ValueError("Movimento inválido. Especifique origem e destino.")

        r1, c1 = int(from_pos[0]), int(from_pos[1])
        r2, c2 = int(to_pos[0]), int(to_pos[1])

        if not (0 <= r1 < 8 and 0 <= c1 < 8 and 0 <= r2 < 8 and 0 <= c2 < 8):
            raise ValueError("Coordenadas fora do tabuleiro.")

        piece = self.state["board"][r1][c1]
        player = self.state["current_player"]

        if not piece or get_piece_owner(piece) != player:
            raise ValueError("Você só pode mover suas próprias peças.")

        legal_moves = self.get_legal_moves_for_square(r1, c1)
        valid_move = None
        for lm in legal_moves:
            if lm["to"] == [r2, c2]:
                valid_move = lm
                break

        if not valid_move:
            raise ValueError("Lance ilegal para esta peça.")

        # Executa o lance no tabuleiro
        target_piece = self.state["board"][r2][c2]
        is_pawn = piece.upper() == "P"
        is_capture = target_piece is not None or valid_move.get("is_en_passant", False)

        # Atualiza o relógio de meio-lance (50 lances)
        if is_pawn or is_capture:
            self.state["halfmove_clock"] = 0
        else:
            self.state["halfmove_clock"] += 1

        # Tratamento de En Passant
        if valid_move.get("is_en_passant"):
            ep_captured_r = r1
            ep_captured_c = c2
            captured_pawn = self.state["board"][ep_captured_r][ep_captured_c]
            self.state["board"][ep_captured_r][ep_captured_c] = None
            self.state["captured"][player].append(captured_pawn)
        elif target_piece:
            self.state["captured"][player].append(target_piece)

        # Tratamento do Roque
        if valid_move.get("is_castling"):
            if c2 == 6:  # Kingside
                rook = self.state["board"][r1][7]
                self.state["board"][r1][7] = None
                self.state["board"][r1][5] = rook
            elif c2 == 2:  # Queenside
                rook = self.state["board"][r1][0]
                self.state["board"][r1][0] = None
                self.state["board"][r1][3] = rook

        # Move a peça
        self.state["board"][r1][c1] = None
        new_piece = piece

        # Promoção de Peão
        if is_pawn and (r2 == 0 or r2 == 7):
            if promotion not in ("Q", "R", "B", "N"):
                promotion = "Q"
            new_piece = promotion if player == "X" else promotion.lower()

        self.state["board"][r2][c2] = new_piece

        # Atualiza direitos de roque
        if piece == "K":
            self.state["castling"]["X"]["kingside"] = False
            self.state["castling"]["X"]["queenside"] = False
        elif piece == "k":
            self.state["castling"]["O"]["kingside"] = False
            self.state["castling"]["O"]["queenside"] = False
        elif piece == "R":
            if r1 == 7 and c1 == 0:
                self.state["castling"]["X"]["queenside"] = False
            elif r1 == 7 and c1 == 7:
                self.state["castling"]["X"]["kingside"] = False
        elif piece == "r":
            if r1 == 0 and c1 == 0:
                self.state["castling"]["O"]["queenside"] = False
            elif r1 == 0 and c1 == 7:
                self.state["castling"]["O"]["kingside"] = False

        # Se torre do adversário for capturada no canto original
        if target_piece == "R":
            if r2 == 7 and c2 == 0:
                self.state["castling"]["X"]["queenside"] = False
            elif r2 == 7 and c2 == 7:
                self.state["castling"]["X"]["kingside"] = False
        elif target_piece == "r":
            if r2 == 0 and c2 == 0:
                self.state["castling"]["O"]["queenside"] = False
            elif r2 == 0 and c2 == 7:
                self.state["castling"]["O"]["kingside"] = False

        # Atualiza alvo de en passant
        if is_pawn and abs(r2 - r1) == 2:
            self.state["en_passant"] = [(r1 + r2) // 2, c1]
        else:
            self.state["en_passant"] = None

        if player == "O":
            self.state["fullmove_number"] += 1

        # Registra último movimento
        from_notation = f"{chr(ord('a') + c1)}{8 - r1}"
        to_notation = f"{chr(ord('a') + c2)}{8 - r2}"
        self.state["last_move"] = {
            "from": [r1, c1],
            "to": [r2, c2],
            "piece": piece,
            "captured": target_piece,
            "san": f"{from_notation}-{to_notation}",
        }

        # Alterna jogador
        next_player = self._other_player(player)
        self.state["current_player"] = next_player
        self._update_status()

        return self.state

    def _update_status(self):
        player = self.state["current_player"]
        other = self._other_player(player)
        in_check = self.is_in_check(player)
        self.state["in_check"] = in_check

        all_legal_moves = self.get_all_legal_moves(player)

        if not all_legal_moves:
            if in_check:
                # Xeque-mate
                self.state["winner"] = other
                self.state["draw"] = False
                self.state["last_event"] = f"Xeque-mate! Jogador {other} venceu a partida."
            else:
                # Afogamento (Stalemate)
                self.state["winner"] = None
                self.state["draw"] = True
                self.state["draw_reason"] = "Afogamento (Rei afogado)"
                self.state["last_event"] = "Empate por afogamento (stalemate)."
            return

        # Regra dos 50 lances
        if self.state["halfmove_clock"] >= 100:
            self.state["winner"] = None
            self.state["draw"] = True
            self.state["draw_reason"] = "Regra dos 50 lances sem capturas ou peões"
            self.state["last_event"] = "Empate pela regra dos 50 lances."
            return

        # Material insuficiente
        if self._is_insufficient_material():
            self.state["winner"] = None
            self.state["draw"] = True
            self.state["draw_reason"] = "Material insuficiente para mate"
            self.state["last_event"] = "Empate por material insuficiente."
            return

        if in_check:
            self.state["last_event"] = f"Xeque! Vez do Jogador {player}."
        else:
            self.state["last_event"] = f"Vez do Jogador {player}."

    def _is_insufficient_material(self):
        pieces = []
        for r in range(8):
            for c in range(8):
                p = self.state["board"][r][c]
                if p:
                    pieces.append((p, r, c))

        if len(pieces) == 2:
            return True  # K vs K
        if len(pieces) == 3:
            types = {p[0].upper() for p in pieces}
            if "B" in types or "N" in types:
                return True  # K+B vs K ou K+N vs K
        if len(pieces) == 4:
            bishops = [p for p in pieces if p[0].upper() == "B"]
            if len(bishops) == 2:
                # 2 bispos de cores opostas ou mesma cor de casa
                b1_color = (bishops[0][1] + bishops[0][2]) % 2
                b2_color = (bishops[1][1] + bishops[1][2]) % 2
                if b1_color == b2_color:
                    return True
        return False

    def is_in_check(self, player, board=None):
        if board is None:
            board = self.state["board"]
        king_piece = "K" if player == "X" else "k"
        king_pos = None
        for r in range(8):
            for c in range(8):
                if board[r][c] == king_piece:
                    king_pos = (r, c)
                    break
            if king_pos:
                break
        if not king_pos:
            return False
        opponent = self._other_player(player)
        return self._is_square_attacked(king_pos[0], king_pos[1], opponent, board)

    def _is_square_attacked(self, r, c, attacking_player, board):
        # Ataques de Peão
        pawn_dir = -1 if attacking_player == "X" else 1
        pawn_char = "P" if attacking_player == "X" else "p"
        for dc in (-1, 1):
            pr, pc = r - pawn_dir, c + dc
            if 0 <= pr < 8 and 0 <= pc < 8 and board[pr][pc] == pawn_char:
                return True

        # Ataques de Cavalo
        knight_char = "N" if attacking_player == "X" else "n"
        knight_moves = [(-2, -1), (-2, 1), (-1, -2), (-1, 2), (1, -2), (1, 2), (2, -1), (2, 1)]
        for dr, dc in knight_moves:
            nr, nc = r + dr, c + dc
            if 0 <= nr < 8 and 0 <= nc < 8 and board[nr][nc] == knight_char:
                return True

        # Ataques de Rei
        king_char = "K" if attacking_player == "X" else "k"
        for dr in (-1, 0, 1):
            for dc in (-1, 0, 1):
                if dr == 0 and dc == 0:
                    continue
                kr, kc = r + dr, c + dc
                if 0 <= kr < 8 and 0 <= kc < 8 and board[kr][kc] == king_char:
                    return True

        # Ataques em Linha Reta (Torre / Dama)
        straight_dirs = [(-1, 0), (1, 0), (0, -1), (0, 1)]
        rook_char = "R" if attacking_player == "X" else "r"
        queen_char = "Q" if attacking_player == "X" else "q"
        for dr, dc in straight_dirs:
            nr, nc = r + dr, c + dc
            while 0 <= nr < 8 and 0 <= nc < 8:
                p = board[nr][nc]
                if p:
                    if p in (rook_char, queen_char):
                        return True
                    break
                nr += dr
                nc += dc

        # Ataques Diagonais (Bispo / Dama)
        diag_dirs = [(-1, -1), (-1, 1), (1, -1), (1, 1)]
        bishop_char = "B" if attacking_player == "X" else "b"
        for dr, dc in diag_dirs:
            nr, nc = r + dr, c + dc
            while 0 <= nr < 8 and 0 <= nc < 8:
                p = board[nr][nc]
                if p:
                    if p in (bishop_char, queen_char):
                        return True
                    break
                nr += dr
                nc += dc

        return False

    def get_pseudo_legal_moves_for_square(self, r, c):
        board = self.state["board"]
        piece = board[r][c]
        if not piece:
            return []

        player = "X" if piece.isupper() else "O"
        p_type = piece.upper()
        moves = []

        if p_type == "P":
            direction = -1 if player == "X" else 1
            start_row = 6 if player == "X" else 1

            # 1 casa à frente
            fr = r + direction
            if 0 <= fr < 8 and board[fr][c] is None:
                moves.append({"from": [r, c], "to": [fr, c]})
                # 2 casas à frente do início
                ffr = r + 2 * direction
                if r == start_row and board[ffr][c] is None:
                    moves.append({"from": [r, c], "to": [ffr, c]})

            # Capturas diagonais
            for dc in (-1, 1):
                tc = c + dc
                if 0 <= fr < 8 and 0 <= tc < 8:
                    target = board[fr][tc]
                    if target and get_piece_owner(target) != player:
                        moves.append({"from": [r, c], "to": [fr, tc]})
                    elif self.state["en_passant"] == [fr, tc]:
                        moves.append({"from": [r, c], "to": [fr, tc], "is_en_passant": True})

        elif p_type == "N":
            knight_offsets = [(-2, -1), (-2, 1), (-1, -2), (-1, 2), (1, -2), (1, 2), (2, -1), (2, 1)]
            for dr, dc in knight_offsets:
                nr, nc = r + dr, c + dc
                if 0 <= nr < 8 and 0 <= nc < 8:
                    target = board[nr][nc]
                    if not target or get_piece_owner(target) != player:
                        moves.append({"from": [r, c], "to": [nr, nc]})

        elif p_type in ("B", "R", "Q"):
            directions = []
            if p_type in ("B", "Q"):
                directions.extend([(-1, -1), (-1, 1), (1, -1), (1, 1)])
            if p_type in ("R", "Q"):
                directions.extend([(-1, 0), (1, 0), (0, -1), (0, 1)])

            for dr, dc in directions:
                nr, nc = r + dr, c + dc
                while 0 <= nr < 8 and 0 <= nc < 8:
                    target = board[nr][nc]
                    if not target:
                        moves.append({"from": [r, c], "to": [nr, nc]})
                    else:
                        if get_piece_owner(target) != player:
                            moves.append({"from": [r, c], "to": [nr, nc]})
                        break
                    nr += dr
                    nc += dc

        elif p_type == "K":
            for dr in (-1, 0, 1):
                for dc in (-1, 0, 1):
                    if dr == 0 and dc == 0:
                        continue
                    nr, nc = r + dr, c + dc
                    if 0 <= nr < 8 and 0 <= nc < 8:
                        target = board[nr][nc]
                        if not target or get_piece_owner(target) != player:
                            moves.append({"from": [r, c], "to": [nr, nc]})

            # Roque
            castling = self.state["castling"][player]
            row = 7 if player == "X" else 0
            if r == row and c == 4 and not self.is_in_check(player):
                opponent = self._other_player(player)
                # Roque Ala do Rei
                if castling["kingside"] and board[row][5] is None and board[row][6] is None:
                    if not self._is_square_attacked(row, 5, opponent, board) and not self._is_square_attacked(row, 6, opponent, board):
                        moves.append({"from": [r, c], "to": [row, 6], "is_castling": True})
                # Roque Ala da Dama
                if castling["queenside"] and board[row][1] is None and board[row][2] is None and board[row][3] is None:
                    if not self._is_square_attacked(row, 3, opponent, board) and not self._is_square_attacked(row, 2, opponent, board):
                        moves.append({"from": [r, c], "to": [row, 2], "is_castling": True})

        return moves

    def get_legal_moves_for_square(self, r, c):
        piece = self.state["board"][r][c]
        if not piece:
            return []
        player = get_piece_owner(piece)
        pseudo = self.get_pseudo_legal_moves_for_square(r, c)
        legal = []

        for m in pseudo:
            to_r, to_c = m["to"]
            # Simula lance no tabuleiro cópia
            sim_board = [row[:] for row in self.state["board"]]
            sim_board[r][c] = None
            sim_board[to_r][to_c] = piece

            if m.get("is_en_passant"):
                sim_board[r][to_c] = None

            if m.get("is_castling"):
                if to_c == 6:
                    sim_board[r][7] = None
                    sim_board[r][5] = "R" if player == "X" else "r"
                elif to_c == 2:
                    sim_board[r][0] = None
                    sim_board[r][3] = "R" if player == "X" else "r"

            if not self.is_in_check(player, sim_board):
                legal.append(m)

        return legal

    def get_all_legal_moves(self, player):
        moves = []
        for r in range(8):
            for c in range(8):
                piece = self.state["board"][r][c]
                if piece and get_piece_owner(piece) == player:
                    moves.extend(self.get_legal_moves_for_square(r, c))
        return moves

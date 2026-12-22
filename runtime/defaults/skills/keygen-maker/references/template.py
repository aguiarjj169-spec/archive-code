# Template keygen (exemplo estrutural)
# Ajuste conforme algoritmo real do alvo.

def normalize_name(name: str) -> bytes:
    return name.strip().upper().encode('utf-8', errors='ignore')


def generate(name: str, hwid: str = "") -> str:
    data = normalize_name(name) + hwid.encode()
    # TODO: substituir pela lógica real (checksum/transform/crypto)
    s = sum(data) & 0xFFFFFFFF
    return f"{s:08X}-{(s ^ 0xA5A5A5A5) & 0xFFFFFFFF:08X}"


if __name__ == "__main__":
    print(generate("TESTE"))

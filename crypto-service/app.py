from __future__ import annotations

import hashlib
import json
from typing import List

from cryptography.hazmat.primitives.asymmetric import rsa
from flask import Flask, jsonify, request
from phe import paillier

app = Flask(__name__)
BASE = 1_000_000

RSA_KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)
RSA_PRIVATE_NUMBERS = RSA_KEY.private_numbers()
RSA_PUBLIC_NUMBERS = RSA_PRIVATE_NUMBERS.public_numbers


def sha256_hex(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


def public_key_to_str(public_key: paillier.PaillierPublicKey) -> str:
    return json.dumps({"n": str(public_key.n)})


def private_key_to_str(private_key: paillier.PaillierPrivateKey) -> str:
    return json.dumps(
        {
            "n": str(private_key.public_key.n),
            "p": str(private_key.p),
            "q": str(private_key.q),
        }
    )


def public_key_from_str(value: str) -> paillier.PaillierPublicKey:
    data = json.loads(value)
    return paillier.PaillierPublicKey(n=int(data["n"]))


def private_key_from_str(value: str) -> paillier.PaillierPrivateKey:
    data = json.loads(value)
    public_key = paillier.PaillierPublicKey(n=int(data["n"]))
    return paillier.PaillierPrivateKey(public_key=public_key, p=int(data["p"]), q=int(data["q"]))


def compute_merkle_root(hashes: List[str]) -> str:
    if not hashes:
        return ""

    level = hashes[:]
    while len(level) > 1:
        if len(level) % 2 == 1:
            level.append(level[-1])

        next_level = []
        for i in range(0, len(level), 2):
            next_level.append(sha256_hex(level[i] + level[i + 1]))
        level = next_level

    return level[0]


@app.get("/health")
def health():
    return jsonify({"status": "ok"})


@app.get("/signing-public-key")
def signing_public_key():
    return jsonify({"n": str(RSA_PUBLIC_NUMBERS.n), "e": str(RSA_PUBLIC_NUMBERS.e)})


@app.post("/generate-keypair")
def generate_keypair():
    public_key, private_key = paillier.generate_paillier_keypair()
    return jsonify(
        {
            "public_key": public_key_to_str(public_key),
            "private_key": private_key_to_str(private_key),
        }
    )


@app.post("/encrypt-vote")
def encrypt_vote():
    payload = request.get_json(force=True)
    public_key = public_key_from_str(payload["public_key"])
    candidate_index = int(payload["candidate_index"])

    if candidate_index < 0:
        return jsonify({"error": "candidate_index must be non-negative"}), 400

    encoded_vote = BASE**candidate_index
    encrypted = public_key.encrypt(encoded_vote)
    return jsonify({"encrypted_vote": str(encrypted.ciphertext())})


@app.post("/tally")
def tally():
    payload = request.get_json(force=True)
    public_key = public_key_from_str(payload["public_key"])
    private_key = private_key_from_str(payload["private_key"])
    encrypted_votes = payload.get("encrypted_votes", [])
    candidate_count = int(payload.get("candidate_count", 1))

    if not encrypted_votes:
        return jsonify({"results": [0] * candidate_count})

    encrypted_numbers = [
        paillier.EncryptedNumber(public_key, int(ciphertext), 0)
        for ciphertext in encrypted_votes
    ]

    aggregate = encrypted_numbers[0]
    for enc in encrypted_numbers[1:]:
        aggregate = aggregate + enc

    decoded_sum = int(private_key.decrypt(aggregate))

    results = []
    for _ in range(candidate_count):
        results.append(decoded_sum % BASE)
        decoded_sum //= BASE

    return jsonify({"results": results})


@app.post("/blind-sign")
def blind_sign():
    payload = request.get_json(force=True)
    blinded_token = int(payload["blinded_token"])

    n = RSA_PUBLIC_NUMBERS.n
    d = RSA_PRIVATE_NUMBERS.d
    signed = pow(blinded_token % n, d, n)

    return jsonify({"signed_blinded_token": str(signed)})


@app.post("/verify-signature")
def verify_signature():
    payload = request.get_json(force=True)
    token = int(payload["token"])
    signature = int(payload["signature"])

    n = RSA_PUBLIC_NUMBERS.n
    e = RSA_PUBLIC_NUMBERS.e
    recovered = pow(signature % n, e, n)
    valid = recovered == (token % n)

    return jsonify({"valid": valid})


@app.post("/merkle-add")
def merkle_add():
    payload = request.get_json(force=True)
    existing_hashes = payload.get("existing_hashes", [])
    new_data = payload["new_data"]

    leaf_hash = sha256_hex(new_data)
    all_hashes = [*existing_hashes, leaf_hash]
    merkle_root = compute_merkle_root(all_hashes)

    return jsonify({"merkle_root": merkle_root, "leaf_hash": leaf_hash})


@app.post("/merkle-verify")
def merkle_verify():
    payload = request.get_json(force=True)
    merkle_root = payload["merkle_root"]
    leaf_hash = payload["leaf_hash"]
    all_hashes = payload.get("all_hashes", [])

    verified = leaf_hash in all_hashes and compute_merkle_root(all_hashes) == merkle_root
    return jsonify({"verified": verified})


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5001)

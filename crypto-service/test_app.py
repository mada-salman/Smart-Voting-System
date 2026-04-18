import json

from app import app


def test_generate_encrypt_tally_roundtrip():
    client = app.test_client()

    keypair = client.post("/generate-keypair", json={}).get_json()
    public_key = keypair["public_key"]
    private_key = keypair["private_key"]

    encrypted_votes = []
    for candidate_index in [0, 2, 2, 1, 0]:
        res = client.post(
            "/encrypt-vote", json={"public_key": public_key, "candidate_index": candidate_index}
        )
        encrypted_votes.append(res.get_json()["encrypted_vote"])

    tally = client.post(
        "/tally",
        json={
            "public_key": public_key,
            "private_key": private_key,
            "encrypted_votes": encrypted_votes,
            "candidate_count": 3,
        },
    ).get_json()

    assert tally["results"] == [2, 1, 2]


def test_blind_sign_and_verify():
    client = app.test_client()

    signing_key = client.get("/signing-public-key").get_json()
    n = int(signing_key["n"])

    token = 123456789
    blinded = token

    signed_blinded = int(
        client.post("/blind-sign", json={"blinded_token": str(blinded)}).get_json()["signed_blinded_token"]
    )

    valid = client.post(
        "/verify-signature", json={"token": str(token % n), "signature": str(signed_blinded)}
    ).get_json()
    assert valid["valid"] is True

    invalid = client.post(
        "/verify-signature", json={"token": str((token + 1) % n), "signature": str(signed_blinded)}
    ).get_json()
    assert invalid["valid"] is False


def test_merkle_add_and_verify():
    client = app.test_client()

    first = client.post("/merkle-add", json={"existing_hashes": [], "new_data": "a"}).get_json()
    second = client.post(
        "/merkle-add", json={"existing_hashes": [first["leaf_hash"]], "new_data": "b"}
    ).get_json()

    verify_ok = client.post(
        "/merkle-verify",
        json={
            "merkle_root": second["merkle_root"],
            "leaf_hash": second["leaf_hash"],
            "all_hashes": [first["leaf_hash"], second["leaf_hash"]],
        },
    ).get_json()

    assert verify_ok["verified"] is True

    verify_bad = client.post(
        "/merkle-verify",
        json={
            "merkle_root": second["merkle_root"],
            "leaf_hash": second["leaf_hash"],
            "all_hashes": [first["leaf_hash"]],
        },
    ).get_json()

    assert verify_bad["verified"] is False

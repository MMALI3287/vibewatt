"""harvest --file reads a bounded session listing."""

from __future__ import annotations

import json

import pytest

from vibewatt import cli, store
from vibewatt.ingest import cloud


def run(path):
    return cli.main(["harvest", "--file", str(path), "--offline", "--tz", "utc"])


def listing(count):
    return json.dumps(
        [
            {
                "id": f"s{i}",
                "external_metadata": {
                    "usage": {"input_tokens": 1, "output_tokens": 1, "cost_usd": 0.01}
                },
            }
            for i in range(count)
        ]
    )


def no_store(monkeypatch):
    def forbidden():
        raise AssertionError("must reject before opening the store")

    monkeypatch.setattr(store, "connect", forbidden)


def test_the_exact_session_boundary_is_accepted(tmp_path, monkeypatch, capsys):
    monkeypatch.setattr(cloud, "MAX_LISTING_SESSIONS", 3)
    path = tmp_path / "limit.json"
    path.write_text(listing(3), encoding="utf-8")

    assert run(path) == 0
    assert "harvested 3 session(s)" in capsys.readouterr().out

    path.write_text(listing(4), encoding="utf-8")
    no_store(monkeypatch)
    with pytest.raises(SystemExit) as exit:
        run(path)
    assert "the limit is 3" in str(exit.value)


def test_an_oversized_real_listing_is_rejected_before_the_store(tmp_path, monkeypatch):
    path = tmp_path / "big.json"
    path.write_text(listing(cloud.MAX_LISTING_SESSIONS + 1), encoding="utf-8")
    no_store(monkeypatch)

    with pytest.raises(SystemExit) as exit:
        run(path)
    assert str(cloud.MAX_LISTING_SESSIONS) in str(exit.value)


def test_the_exact_byte_boundary_is_accepted_and_one_more_is_rejected(
    tmp_path, monkeypatch
):
    monkeypatch.setattr(cloud, "MAX_LISTING_BYTES", 64)
    path = tmp_path / "bytes.json"
    content = '{"ccr": []}'
    path.write_text(content + " " * (64 - len(content)), encoding="utf-8")

    # Exactly at the limit it is read, then rejected for holding no entries.
    with pytest.raises(SystemExit) as exit:
        run(path)
    assert "holds no session entries" in str(exit.value)

    path.write_text(content + " " * (65 - len(content)), encoding="utf-8")
    no_store(monkeypatch)
    with pytest.raises(SystemExit) as exit:
        run(path)
    assert "larger than" in str(exit.value)


@pytest.mark.parametrize(
    "wrap",
    [
        lambda entries: entries,
        lambda entries: {"data": entries},
        lambda entries: {"ccr": entries},
        lambda entries: {"ccr": {"data": entries}},
    ],
)
def test_envelope_forms_are_accepted(wrap, tmp_path, capsys):
    entry = {
        "id": "one",
        "external_metadata": {
            "usage": {"input_tokens": 1, "output_tokens": 1, "cost_usd": 0.5}
        },
    }
    path = tmp_path / "sessions.json"
    path.write_text(json.dumps(wrap([entry])), encoding="utf-8")

    assert run(path) == 0
    assert "harvested 1 session(s)" in capsys.readouterr().out


@pytest.mark.parametrize(
    ("content", "message"),
    [(b"\xff\xfe not utf-8", "cannot read"), (b"{not json", "cannot read")],
)
def test_invalid_input_is_a_readable_error(content, message, tmp_path):
    path = tmp_path / "bad.json"
    path.write_bytes(content)

    with pytest.raises(SystemExit) as exit:
        run(path)
    assert message in str(exit.value)


def test_reharvesting_is_idempotent_and_keeps_the_reason_counts(tmp_path, capsys):
    entry = {
        "id": "dup",
        "external_metadata": {
            "usage": {"input_tokens": 1, "output_tokens": 1, "cost_usd": 0.5}
        },
    }
    path = tmp_path / "sessions.json"
    path.write_text(
        json.dumps(
            [
                entry,
                {"id": "no-usage"},
                {"external_metadata": {"usage": {"input_tokens": 1}}},
            ]
        ),
        encoding="utf-8",
    )

    assert run(path) == 0
    assert (
        "harvested 1 session(s), skipped 1 with no usage block, 1 without an id"
        in capsys.readouterr().out
    )
    assert run(path) == 0
    assert "harvested 1 session(s)" in capsys.readouterr().out

    with store.connect() as conn:
        assert (
            conn.execute("SELECT COUNT(*) FROM sessions WHERE harvested=1").fetchone()[
                0
            ]
            == 1
        )

"""The demo server owns its temporary data directory."""

from __future__ import annotations

import importlib.util
import os
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]


def load_demo():
    spec = importlib.util.spec_from_file_location(
        "demo_server", ROOT / "scripts" / "demo_server.py"
    )
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


@pytest.fixture
def demo(tmp_path, monkeypatch):
    """A demo launch whose owned directory is a known synthetic one."""
    module = load_demo()
    owned = tmp_path / "owned-demo-data"
    owned.mkdir()
    monkeypatch.setattr(module.tempfile, "mkdtemp", lambda prefix: str(owned))
    monkeypatch.setattr(module, "write_transcripts", lambda root, today: None)
    monkeypatch.setattr(sys, "argv", ["demo_server.py"])

    import uvicorn

    # isolate() sets os.environ and the cwd directly, so save them around it.
    saved_env = dict(os.environ)
    saved_cwd = Path.cwd()
    yield module, owned, uvicorn
    os.chdir(saved_cwd)
    os.environ.clear()
    os.environ.update(saved_env)


def test_the_owned_directory_is_removed_after_a_normal_exit(demo, monkeypatch):
    module, owned, uvicorn = demo
    monkeypatch.setattr(uvicorn, "run", lambda *args, **kwargs: None)

    module.main()

    assert not owned.exists()


def test_the_owned_directory_is_removed_on_a_startup_failure(demo, monkeypatch):
    module, owned, uvicorn = demo

    def failing(*args, **kwargs):
        raise RuntimeError("bind failed")

    monkeypatch.setattr(uvicorn, "run", failing)
    before = Path.cwd()

    with pytest.raises(RuntimeError):
        module.main()

    assert Path.cwd() == before
    assert not owned.exists()


def test_the_owned_directory_is_removed_on_interrupt(demo, monkeypatch):
    module, owned, uvicorn = demo

    def interrupted(*args, **kwargs):
        raise KeyboardInterrupt

    monkeypatch.setattr(uvicorn, "run", interrupted)

    with pytest.raises(KeyboardInterrupt):
        module.main()

    assert not owned.exists()


def test_keep_data_reports_the_retained_path(demo, monkeypatch, capsys):
    module, owned, uvicorn = demo
    monkeypatch.setattr(sys, "argv", ["demo_server.py", "--keep-data"])
    monkeypatch.setattr(uvicorn, "run", lambda *args, **kwargs: None)

    module.main()

    assert owned.exists()
    assert str(owned) in capsys.readouterr().out


@pytest.mark.skipif(
    os.name != "nt",
    reason="only Windows refuses to remove a directory with an open handle",
)
def test_an_open_handle_leaves_the_directory_with_a_note(demo, monkeypatch, capsys):
    module, owned, uvicorn = demo
    monkeypatch.setattr(uvicorn, "run", lambda *args, **kwargs: None)
    held = (owned / "held.txt").open("w")
    try:
        module.main()
    finally:
        held.close()

    assert owned.exists()
    assert "could not remove" in capsys.readouterr().err

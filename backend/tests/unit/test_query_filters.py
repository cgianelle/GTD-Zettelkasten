from app.services.query_filters import escape_like


def test_escape_like_neutralises_wildcards_and_backslashes():
    assert escape_like("100%_done\\") == "100\\%\\_done\\\\"


def test_escape_like_leaves_plain_text_alone():
    assert escape_like("plain text") == "plain text"

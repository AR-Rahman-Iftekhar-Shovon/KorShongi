import pytest

from app.services import client_service, demo_data
from tests.conftest import requires_db


@requires_db
def test_demo_clients_go_only_into_an_empty_list(db):
    count = demo_data.add_demo_clients(db)
    assert client_service.list_clients(db).total == count - 1
    assert client_service.list_clients(db, archived=True).total == 1
    with pytest.raises(ValueError):
        demo_data.add_demo_clients(db)

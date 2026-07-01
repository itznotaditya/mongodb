from app.mongo.query_shape import candidate_compound_index, extract_filter_fields, hash_query_shape


def test_extract_filter_fields() -> None:
    equality, range_fields, other = extract_filter_fields(
        {"tenantId": "t1", "status": {"$eq": "pending"}, "createdAt": {"$gte": "x"}, "$or": []}
    )
    assert equality == ["tenantId", "status"]
    assert range_fields == ["createdAt"]
    assert other == ["$or"]


def test_candidate_compound_index() -> None:
    candidate = candidate_compound_index(
        {"tenantId": "t1", "status": "pending", "amount": {"$gte": 50}},
        {"createdAt": -1},
    )
    assert candidate == {"tenantId": 1, "status": 1, "createdAt": -1, "amount": 1}


def test_hash_query_shape_is_stable() -> None:
    one = hash_query_shape({"b": 1, "a": 2})
    two = hash_query_shape({"a": 2, "b": 1})
    assert one == two

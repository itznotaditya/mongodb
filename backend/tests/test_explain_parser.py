from app.mongo.explain import parse_explain_metrics


def test_parse_basic_collscan_explain() -> None:
    explain = {
        "queryPlanner": {"winningPlan": {"stage": "COLLSCAN"}},
        "executionStats": {
            "executionTimeMillis": 123,
            "totalDocsExamined": 1000,
            "totalKeysExamined": 0,
            "nReturned": 10,
            "executionStages": {"stage": "COLLSCAN"},
        },
    }
    metrics = parse_explain_metrics(explain)
    assert metrics.execution_time_millis == 123
    assert metrics.total_docs_examined == 1000
    assert metrics.n_returned == 10
    assert metrics.docs_examined_to_returned_ratio == 100.0
    assert metrics.has_collection_scan is True
    assert metrics.has_index_scan is False

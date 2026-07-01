import React, { useState, useEffect } from 'react';
import { HelpCircle, Play, AlertOctagon, AlertTriangle, ShieldCheck, Cpu, Copy, BookOpen } from 'lucide-react';

export default function QueryAdvisorView({ backendUrl, apiToken, showNotification, defaultDatabase = '', defaultCollection = '' }) {
  const [db, setDb] = useState(defaultDatabase);
  const [collection, setCollection] = useState(defaultCollection);
  const [operation, setOperation] = useState('find');
  const [filterStr, setFilterStr] = useState('{\n  \n}');
  const [sortStr, setSortStr] = useState('{\n  \n}');
  const [projectionStr, setProjectionStr] = useState('{\n  \n}');
  const [pipelineStr, setPipelineStr] = useState('[\n  \n]');
  const [limit, setLimit] = useState(50);
  const [useLlm, setUseLlm] = useState(true);

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  // Dropdown states
  const [dbList, setDbList] = useState([]);
  const [colList, setColList] = useState([]);

  const fetchDbList = async () => {
    try {
      const response = await fetch(`${backendUrl}/api/v1/databases`, {
        headers: { 'X-API-Token': apiToken }
      });
      if (!response.ok) throw new Error('Failed to load databases list');
      const data = await response.json();
      setDbList(data.databases || []);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchColList = async (dbName) => {
    if (!dbName) {
      setColList([]);
      return;
    }
    try {
      const response = await fetch(`${backendUrl}/api/v1/databases/${dbName}/collections`, {
        headers: { 'X-API-Token': apiToken }
      });
      if (!response.ok) throw new Error('Failed to load collections list');
      const data = await response.json();
      setColList(data.collections || []);
    } catch (err) {
      console.error(err);
      setColList([]);
    }
  };

  useEffect(() => {
    fetchDbList();
  }, [backendUrl, apiToken]);

  useEffect(() => {
    const loadInitial = async () => {
      if (defaultDatabase) {
        setDb(defaultDatabase);
        try {
          const response = await fetch(`${backendUrl}/api/v1/databases/${defaultDatabase}/collections`, {
            headers: { 'X-API-Token': apiToken }
          });
          if (response.ok) {
            const data = await response.json();
            const cols = data.collections || [];
            setColList(cols);
            if (defaultCollection && cols.includes(defaultCollection)) {
              setCollection(defaultCollection);
            } else {
              setCollection('');
            }
          }
        } catch (err) {
          console.error(err);
        }
      }
    };
    loadInitial();
  }, [defaultDatabase, defaultCollection, backendUrl, apiToken]);

  const handleDbChange = (dbName) => {
    setDb(dbName);
    setCollection('');
    setColList([]);
    if (dbName) {
      fetchColList(dbName);
    }
  };

  const handleAnalyze = async (e) => {
    e.preventDefault();
    if (!db.trim() || !collection.trim()) {
      showNotification('Database and Collection names are required', 'error');
      return;
    }

    setLoading(true);
    setResult(null);

    // Parsing inputs
    let filterObj = {};
    let sortObj = null;
    let projectionObj = null;
    let pipelineList = null;

    try {
      if (operation === 'find') {
        const fClean = filterStr.trim();
        if (fClean && fClean !== '{}') {
          filterObj = JSON.parse(fClean);
        }
        const sClean = sortStr.trim();
        if (sClean && sClean !== '{}') {
          sortObj = JSON.parse(sClean);
        }
        const pClean = projectionStr.trim();
        if (pClean && pClean !== '{}') {
          projectionObj = JSON.parse(pClean);
        }
      } else {
        const pipeClean = pipelineStr.trim();
        if (pipeClean && pipeClean !== '[]') {
          pipelineList = JSON.parse(pipeClean);
          if (!Array.isArray(pipelineList)) {
            throw new Error('Pipeline must be a JSON Array');
          }
        }
      }
    } catch (err) {
      console.error(err);
      showNotification(`JSON parsing error: ${err.message}`, 'error');
      setLoading(false);
      return;
    }

    const payload = {
      database: db.trim(),
      collection: collection.trim(),
      operation,
      limit: parseInt(limit, 10) || 50,
      use_llm: useLlm,
      ...(operation === 'find' ? {
        filter: filterObj,
        sort: sortObj,
        projection: projectionObj
      } : {
        pipeline: pipelineList
      })
    };

    try {
      const response = await fetch(`${backendUrl}/api/v1/queries/analyze`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-API-Token': apiToken
        },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const errBody = await response.json().catch(() => ({}));
        throw new Error(errBody.detail || `Server returned ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      setResult(data);
      showNotification('Query analysis completed successfully', 'success');
    } catch (err) {
      console.error(err);
      showNotification(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    showNotification('Copied to clipboard!', 'success');
  };

  const getSeverityBadgeClass = (sev) => {
    switch (sev) {
      case 'critical':
      case 'high': return 'badge-high';
      case 'medium': return 'badge-medium';
      case 'low': return 'badge-low';
      default: return 'badge-ok';
    }
  };

  return (
    <div className="split-pane">
      
      {/* Left Pane - Form Inputs */}
      <div className="split-left card" style={{ maxWidth: '380px', minWidth: '320px' }}>
        <div className="card-title">
          <Play size={18} /> Query Input Parameters
        </div>
        <form onSubmit={handleAnalyze} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          
          <div className="form-group">
            <label className="form-label">Database Name</label>
            <select 
              className="form-select" 
              value={db} 
              onChange={(e) => handleDbChange(e.target.value)} 
              required
            >
              <option value="">-- Choose DB --</option>
              {dbList.map((dbName) => (
                <option key={dbName} value={dbName}>{dbName}</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Collection Name</label>
            <select 
              className="form-select" 
              value={collection} 
              onChange={(e) => setCollection(e.target.value)} 
              disabled={!db}
              required
            >
              <option value="">-- Choose Collection --</option>
              {colList.map((colName) => (
                <option key={colName} value={colName}>{colName}</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Operation Mode</label>
            <select className="form-select" value={operation} onChange={(e) => setOperation(e.target.value)}>
              <option value="find">Find / Query Block</option>
              <option value="aggregate">Aggregation Pipeline</option>
            </select>
          </div>

          {operation === 'find' ? (
            <>
              <div className="form-group">
                <label className="form-label">Filter (JSON)</label>
                <textarea 
                  className="form-textarea" 
                  value={filterStr} 
                  onChange={(e) => setFilterStr(e.target.value)}
                  style={{ height: '100px' }}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Sort Document (JSON)</label>
                <textarea 
                  className="form-textarea" 
                  value={sortStr} 
                  onChange={(e) => setSortStr(e.target.value)}
                  style={{ height: '70px' }}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Projection Document (JSON)</label>
                <textarea 
                  className="form-textarea" 
                  value={projectionStr} 
                  onChange={(e) => setProjectionStr(e.target.value)}
                  style={{ height: '70px' }}
                />
              </div>
            </>
          ) : (
            <div className="form-group">
              <label className="form-label">Aggregation Pipeline (JSON Array)</label>
              <textarea 
                className="form-textarea" 
                value={pipelineStr} 
                onChange={(e) => setPipelineStr(e.target.value)}
                style={{ height: '240px' }}
              />
            </div>
          )}

          <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
            <div className="form-group" style={{ flex: 1 }}>
              <label className="form-label">Limit</label>
              <input 
                type="number" 
                className="form-input" 
                value={limit} 
                onChange={(e) => setLimit(e.target.value)} 
                min="1" 
                max="10000" 
              />
            </div>
            
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-muted)', cursor: 'pointer', marginTop: '1.25rem' }}>
              <input 
                type="checkbox" 
                checked={useLlm} 
                onChange={(e) => setUseLlm(e.target.checked)} 
                style={{ accentColor: 'var(--primary-mint)' }}
              />
              LLM Advice
            </label>
          </div>

          <button type="submit" className="btn btn-primary" style={{ marginTop: '0.5rem' }} disabled={loading}>
            {loading ? (
              <>
                <div className="spinner" style={{ width: '14px', height: '14px', borderTopColor: '#fff' }}></div>
                <span>Analyzing Stats...</span>
              </>
            ) : (
              <>
                <Play size={14} />
                <span>Explain & Optimize</span>
              </>
            )}
          </button>

        </form>
      </div>

      {/* Right Pane - Results Area */}
      <div className="split-right">
        {loading && (
          <div className="card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '350px' }}>
            <div className="spinner"></div>
            <h3 style={{ marginTop: '1rem' }}>Executing Mongo Explain...</h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              Extracting winning plans and evaluating execution metrics. Please wait.
            </p>
          </div>
        )}

        {!loading && !result && (
          <div className="card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '400px', border: '2px dashed var(--border-solid)', backgroundColor: 'transparent' }}>
            <Cpu size={48} style={{ color: 'var(--border-solid)', marginBottom: '1rem' }} />
            <h3 style={{ color: 'var(--text-muted)', fontWeight: 600 }}>Performance Analysis Panel</h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', maxWidth: '350px', textAlign: 'center', marginTop: '0.25rem' }}>
              Fill in your database parameters and query criteria. Antigravity will extract raw <code>explain()</code> stats and outline improvements.
            </p>
          </div>
        )}

        {result && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            
            {/* Summary Info */}
            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.5rem' }}>
                <div>
                  <h3 style={{ fontSize: '1.2rem', color: 'var(--text-dark)' }}>
                    Query Analysis: {result.database}.{result.collection}
                  </h3>
                  <span style={{ fontSize: '0.75rem', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>
                    HASH: {result.query_hash}
                  </span>
                </div>
                <span className={`badge ${getSeverityBadgeClass(result.severity)}`} style={{ fontSize: '0.85rem', padding: '0.3rem 0.75rem' }}>
                  {result.severity} Impact
                </span>
              </div>
              <p style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--text-dark)', backgroundColor: 'var(--secondary-mint)', padding: '0.75rem 1rem', borderRadius: '6px', borderLeft: '4px solid var(--primary-mint)' }}>
                {result.summary}
              </p>
            </div>

            {/* Execution Metrics Grid */}
            <div className="card">
              <div className="card-title">
                <Cpu size={18} /> Engine Execution Metrics
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem' }}>
                
                <div className="metric-box">
                  <span className="metric-label">Execution Time</span>
                  <span className="metric-value">{result.metrics.execution_time_millis ?? 'N/A'} ms</span>
                </div>

                <div className="metric-box">
                  <span className="metric-label">Docs Examined</span>
                  <span className="metric-value">{result.metrics.total_docs_examined ?? 0}</span>
                </div>

                <div className="metric-box">
                  <span className="metric-label">Keys Examined</span>
                  <span className="metric-value">{result.metrics.total_keys_examined ?? 0}</span>
                </div>

                <div className="metric-box">
                  <span className="metric-label">Docs Returned</span>
                  <span className="metric-value">{result.metrics.n_returned ?? 0}</span>
                </div>
              </div>

              {/* Warnings and Plan Details */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '0.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-light)', paddingBottom: '0.5rem', fontSize: '0.9rem' }}>
                  <span style={{ fontWeight: 600, color: 'var(--text-muted)' }}>Winning Stage:</span>
                  <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--primary-mint)' }}>
                    {result.metrics.winning_plan_stage || 'UNKNOWN'}
                  </span>
                </div>

                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.25rem' }}>
                  <span className={`badge ${result.metrics.has_collection_scan ? 'badge-high' : 'badge-ok'}`}>
                    {result.metrics.has_collection_scan ? 'Collection Scan (COLLSCAN)' : 'No Collection Scan'}
                  </span>
                  <span className={`badge ${result.metrics.has_index_scan ? 'badge-ok' : 'badge-medium'}`}>
                    {result.metrics.has_index_scan ? 'Index Scan (IXSCAN)' : 'No Index Scan'}
                  </span>
                  {result.metrics.has_sort_stage && (
                    <span className="badge badge-high">In-Memory Sort Stage</span>
                  )}
                </div>
              </div>
            </div>

            {/* Findings List */}
            {result.findings && result.findings.length > 0 && (
              <div className="card">
                <div className="card-title" style={{ color: 'var(--status-high)' }}>
                  <AlertOctagon size={18} /> Optimizer Rules Triggered ({result.findings.length})
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {result.findings.map((f, index) => (
                    <div key={index} className={`alert-banner ${f.severity === 'high' || f.severity === 'critical' ? 'alert-banner-high' : 'alert-banner-medium'}`}>
                      <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <span style={{ fontWeight: 700, fontSize: '0.9rem' }}>Code: {f.code}</span>
                          <span className={`badge ${getSeverityBadgeClass(f.severity)}`} style={{ fontSize: '0.6rem' }}>
                            {f.severity}
                          </span>
                        </div>
                        <p style={{ fontSize: '0.85rem', marginTop: '0.15rem' }}>{f.message}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Index Recommendations */}
            {result.recommendations && result.recommendations.length > 0 && (
              <div className="card">
                <div className="card-title" style={{ color: 'var(--primary-mint)' }}>
                  <ShieldCheck size={18} /> Recommended Index Optimization
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  {result.recommendations.map((rec, index) => (
                    <div key={index} style={{ border: '2px solid var(--secondary-mint-border)', borderRadius: '6px', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.75rem', backgroundColor: 'var(--secondary-mint)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <h4 style={{ color: 'var(--primary-mint)', fontWeight: 700 }}>{rec.title}</h4>
                        <span className="badge badge-high" style={{ fontSize: '0.65rem' }}>Suggested</span>
                      </div>
                      
                      <p style={{ fontSize: '0.85rem', color: 'var(--text-dark)' }}>
                        <strong>Rationale:</strong> {rec.reason}
                      </p>

                      {rec.risk && (
                        <p style={{ fontSize: '0.85rem', color: 'var(--status-high)' }}>
                          <strong>Risk Warning:</strong> {rec.risk}
                        </p>
                      )}

                      {rec.command && (
                        <div className="code-editor-container">
                          <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>MongoDB Command</span>
                          <div style={{ position: 'relative' }}>
                            <pre style={{ margin: 0, paddingRight: '2.5rem', backgroundColor: 'var(--card-white)' }}>
                              <code style={{ fontSize: '0.8rem' }}>{rec.command}</code>
                            </pre>
                            <button 
                              type="button" 
                              className="btn btn-secondary btn-icon-only" 
                              onClick={() => copyToClipboard(rec.command)}
                              style={{ position: 'absolute', top: '0.5rem', right: '0.5rem', padding: '0.25rem' }}
                              title="Copy Command"
                            >
                              <Copy size={12} />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* LLM Explanation Block */}
            {result.llm_explanation && (
              <div className="card">
                <div className="card-title">
                  <BookOpen size={18} /> LLM Assistant Explanation
                </div>
                <div style={{ whiteSpace: 'pre-wrap', fontSize: '0.9rem', lineHeight: '1.6', color: 'var(--text-dark)', backgroundColor: 'var(--bg-beige)', padding: '1rem', borderRadius: '6px', border: '1px solid var(--border-solid)', fontFamily: 'var(--font-sans)' }}>
                  {result.llm_explanation}
                </div>
              </div>
            )}

          </div>
        )}
      </div>

    </div>
  );
}

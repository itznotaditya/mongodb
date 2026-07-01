import React, { useState } from 'react';
import { Play, Code, AlertCircle, CheckCircle, RefreshCw } from 'lucide-react';

export default function AtlasApiView({ backendUrl, apiToken, showNotification }) {
  const [selectedEndpoint, setSelectedEndpoint] = useState('/projects');
  const [projectId, setProjectId] = useState('');
  const [clusterName, setClusterName] = useState('');
  const [alertStatus, setAlertStatus] = useState('');
  
  const [loading, setLoading] = useState(false);
  const [responseJson, setResponseJson] = useState(null);
  const [error, setError] = useState(null);

  const endpoints = [
    { path: '/projects', name: 'List Projects', method: 'GET', description: 'List all Atlas projects.' },
    { path: '/clusters', name: 'List Clusters', method: 'GET', description: 'List clusters in the project.' },
    { path: '/clusters/{cluster_name}', name: 'Get Cluster Detail', method: 'GET', description: 'Retrieve configuration details for a single cluster.' },
    { path: '/alerts', name: 'List Alerts', method: 'GET', description: 'List alerts generated in this project.' },
    { path: '/database-users', name: 'List Database Users', method: 'GET', description: 'List MongoDB database users.' },
    { path: '/network-access', name: 'List Network Access', method: 'GET', description: 'List network security access whitelist rules.' },
    { path: '/summary', name: 'Get Inventory Summary', method: 'GET', description: 'Consolidate clusters, users, network, and active warnings.' }
  ];

  const activeEndpoint = endpoints.find(e => e.path === selectedEndpoint);

  const handleExecute = async (e) => {
    e.preventDefault();
    setLoading(true);
    setResponseJson(null);
    setError(null);

    // Build URL
    let path = selectedEndpoint;
    if (path.includes('{cluster_name}')) {
      if (!clusterName.trim()) {
        showNotification('Cluster Name parameter is required', 'error');
        setLoading(false);
        return;
      }
      path = path.replace('{cluster_name}', encodeURIComponent(clusterName.trim()));
    }

    // Build Query Parameters
    const params = new URLSearchParams();
    if (projectId.trim()) {
      params.append('project_id', projectId.trim());
    }
    if (selectedEndpoint === '/alerts' && alertStatus.trim()) {
      params.append('status', alertStatus.trim());
    }

    const queryStr = params.toString() ? `?${params.toString()}` : '';
    const fullUrl = `${backendUrl}/api/v1/atlas-inventory${path}${queryStr}`;

    try {
      const response = await fetch(fullUrl, {
        headers: { 'X-API-Token': apiToken }
      });
      
      const text = await response.text();
      let parsed = {};
      try {
        parsed = JSON.parse(text);
      } catch (pErr) {
        parsed = { rawText: text };
      }

      if (!response.ok) {
        throw new Error(parsed.detail || `HTTP Error ${response.status}: ${response.statusText}`);
      }

      setResponseJson(parsed);
      showNotification('API call executed successfully', 'success');
    } catch (err) {
      console.error(err);
      setError(err.message);
      showNotification(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="split-pane">
      {/* Left Sidebar - Select Endpoint & Params */}
      <div className="split-left card" style={{ maxWidth: '380px', minWidth: '320px' }}>
        <div className="card-title">
          <Code size={18} /> Atlas API Endpoints
        </div>
        
        <form onSubmit={handleExecute} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          
          <div className="form-group">
            <label className="form-label">Endpoint</label>
            <select 
              className="form-select" 
              value={selectedEndpoint} 
              onChange={(e) => {
                setSelectedEndpoint(e.target.value);
                setResponseJson(null);
                setError(null);
              }}
            >
              {endpoints.map((ep) => (
                <option key={ep.path} value={ep.path}>
                  {ep.name}
                </option>
              ))}
            </select>
          </div>

          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>
            {activeEndpoint?.description}
          </p>

          <hr style={{ border: 'none', borderTop: '1px solid var(--border-light)' }} />

          <h4 style={{ fontSize: '0.85rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)' }}>Parameters</h4>

          <div className="form-group">
            <label className="form-label">Project ID (Optional)</label>
            <input 
              type="text" 
              className="form-input" 
              value={projectId} 
              onChange={(e) => setProjectId(e.target.value)} 
              placeholder="Defaults to env config" 
            />
          </div>

          {selectedEndpoint.includes('{cluster_name}') && (
            <div className="form-group">
              <label className="form-label">Cluster Name</label>
              <input 
                type="text" 
                className="form-input" 
                value={clusterName} 
                onChange={(e) => setClusterName(e.target.value)} 
                placeholder="e.g. Cluster0"
                required 
              />
            </div>
          )}

          {selectedEndpoint === '/alerts' && (
            <div className="form-group">
              <label className="form-label">Alert Status (Optional)</label>
              <select className="form-select" value={alertStatus} onChange={(e) => setAlertStatus(e.target.value)}>
                <option value="">All Statuses</option>
                <option value="OPEN">OPEN Only</option>
                <option value="CLOSED">CLOSED Only</option>
              </select>
            </div>
          )}

          <button type="submit" className="btn btn-primary" style={{ marginTop: '0.5rem' }} disabled={loading}>
            {loading ? (
              <>
                <RefreshCw size={14} className="spinner" />
                <span>Requesting...</span>
              </>
            ) : (
              <>
                <Play size={14} />
                <span>Execute API Call</span>
              </>
            )}
          </button>

        </form>
      </div>

      {/* Right Content Area - Output Viewer */}
      <div className="split-right">
        {loading ? (
          <div className="card loader-container" style={{ minHeight: '400px' }}>
            <div className="spinner"></div>
            <h3>Fetching Endpoint Output</h3>
            <p style={{ color: 'var(--text-muted)' }}>Calling Atlas Admin interfaces...</p>
          </div>
        ) : error ? (
          <div className="card">
            <div className="alert-banner alert-banner-high">
              <AlertCircle size={20} />
              <div>
                <h3 style={{ fontSize: '1rem', fontWeight: 700 }}>Execution Failed</h3>
                <p style={{ fontSize: '0.85rem' }}>{error}</p>
              </div>
            </div>
          </div>
        ) : responseJson ? (
          <div className="card" style={{ gap: '0.75rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '2px solid var(--border-light)', paddingBottom: '0.5rem' }}>
              <h3 style={{ fontSize: '1.1rem', color: 'var(--primary-mint)' }}>
                Response Status: 200 OK
              </h3>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                {activeEndpoint?.method} {activeEndpoint?.path}
              </span>
            </div>

            <pre style={{ margin: 0, overflowX: 'auto', backgroundColor: '#FAF9F6', border: '2px solid var(--border-solid)', maxHeight: '600px' }}>
              <code style={{ fontSize: '0.85rem', lineHeight: '1.4' }}>
                {JSON.stringify(responseJson, null, 2)}
              </code>
            </pre>
          </div>
        ) : (
          <div className="card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '400px', border: '2px dashed var(--border-solid)', backgroundColor: 'transparent' }}>
            <Code size={48} style={{ color: 'var(--border-solid)', marginBottom: '1rem' }} />
            <h3>Atlas API Response Viewer</h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', maxWidth: '350px', textAlign: 'center', marginTop: '0.25rem' }}>
              Select an endpoint, specify variables on the left pane, and trigger the call to inspect live Atlas response JSON metadata.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

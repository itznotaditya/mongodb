import React, { useState, useEffect } from 'react';
import { RefreshCw, Server, AlertTriangle, Shield, Key, Cpu, Wifi } from 'lucide-react';

export default function DashboardView({ backendUrl, apiToken, showNotification }) {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  const fetchSummary = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`${backendUrl}/api/v1/atlas-inventory/summary`, {
        headers: {
          'X-API-Token': apiToken
        }
      });
      if (!response.ok) {
        throw new Error(`Failed to fetch Atlas inventory summary: ${response.statusText}`);
      }
      const result = await response.json();
      setData(result);
    } catch (err) {
      console.error(err);
      setError(err.message);
      showNotification('Error loading Atlas summary data', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSummary();
  }, [backendUrl, apiToken]);

  if (loading) {
    return (
      <div className="loader-container">
        <div className="spinner"></div>
        <p style={{ color: 'var(--text-muted)', fontWeight: 600 }}>Loading MongoDB Atlas Summary...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="card">
        <div className="alert-banner alert-banner-high">
          <AlertTriangle size={24} />
          <div>
            <h3>Error Loading Dashboard</h3>
            <p>{error}</p>
          </div>
        </div>
        <button className="btn btn-primary" onClick={fetchSummary} style={{ alignSelf: 'flex-start' }}>
          <RefreshCw size={16} /> Retry Connection
        </button>
      </div>
    );
  }

  if (!data) return null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      
      {/* Risk Hints Section */}
      {data.risk_hints && data.risk_hints.length > 0 && (
        <div className="card" style={{ backgroundColor: 'var(--status-high-bg)', borderColor: 'var(--status-high-border)' }}>
          <div className="card-title" style={{ color: 'var(--status-high)', borderBottomColor: 'var(--status-high-border)' }}>
            <AlertTriangle size={20} /> Security Risk Notifications
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {data.risk_hints.map((hint, i) => (
              <div key={i} className="alert-banner alert-banner-high" style={{ padding: '0.5rem 0.75rem' }}>
                <Shield size={16} style={{ color: 'var(--status-high)', flexShrink: 0, marginTop: '2px' }} />
                <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>{hint}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* KPI Cards Grid */}
      <div className="grid-3">
        <div className="card" style={{ position: 'relative', overflow: 'hidden' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <p style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Database Clusters</p>
              <h2 style={{ fontSize: '2.5rem', fontWeight: 800, color: 'var(--primary-mint)', marginTop: '0.25rem' }}>{data.cluster_count}</h2>
            </div>
            <Server size={40} style={{ color: 'var(--secondary-mint-border)' }} />
          </div>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>MongoDB Atlas Database clusters</p>
        </div>

        <div className="card" style={{ position: 'relative', overflow: 'hidden' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <p style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Active Open Alerts</p>
              <h2 style={{ fontSize: '2.5rem', fontWeight: 800, color: data.open_alert_count > 0 ? 'var(--status-high)' : 'var(--primary-mint)', marginTop: '0.25rem' }}>
                {data.open_alert_count}
              </h2>
            </div>
            <AlertTriangle size={40} style={{ color: data.open_alert_count > 0 ? 'var(--status-high-border)' : 'var(--secondary-mint-border)' }} />
          </div>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Triggered alerts requiring DBA attention</p>
        </div>

        <div className="card" style={{ position: 'relative', overflow: 'hidden' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <p style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Database Users</p>
              <h2 style={{ fontSize: '2.5rem', fontWeight: 800, color: 'var(--primary-mint)', marginTop: '0.25rem' }}>{data.database_user_count}</h2>
            </div>
            <Key size={40} style={{ color: 'var(--secondary-mint-border)' }} />
          </div>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Access credentials configured</p>
        </div>
      </div>

      {/* Main Grid: Clusters & Alerts */}
      <div className="grid-2">
        
        {/* Cluster List */}
        <div className="card">
          <div className="card-title">
            <Cpu size={20} /> Active Cluster Configurations
          </div>
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Version</th>
                  <th>Instance / Specs</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {data.clusters && data.clusters.length > 0 ? (
                  data.clusters.map((cluster) => (
                    <tr key={cluster.name}>
                      <td style={{ fontWeight: 700 }}>{cluster.name}</td>
                      <td>
                        <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem' }}>v{cluster.mongo_db_version}</span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                          <span style={{ fontWeight: 600, fontSize: '0.85rem' }}>{cluster.instance_size || 'Serverless'}</span>
                          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{cluster.provider} | {cluster.region}</span>
                        </div>
                      </td>
                      <td>
                        <span className={`badge ${cluster.state_name === 'IDLE' ? 'badge-ok' : 'badge-medium'}`}>
                          {cluster.state_name.toLowerCase()}
                        </span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="4" style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No clusters found.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Alerts / Risks List */}
        <div className="card">
          <div className="card-title">
            <Shield size={20} /> Security & System Alerts
          </div>
          {data.open_alerts && data.open_alerts.length > 0 ? (
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>Alert Type</th>
                    <th>Cluster</th>
                    <th>Metric / Details</th>
                  </tr>
                </thead>
                <tbody>
                  {data.open_alerts.map((alert) => (
                    <tr key={alert.id}>
                      <td style={{ fontWeight: 600 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--status-high)' }}>
                          <AlertTriangle size={14} />
                          <span>{alert.event_type_name.replace(/_/g, ' ')}</span>
                        </div>
                      </td>
                      <td style={{ fontWeight: 700 }}>{alert.cluster_name || 'N/A'}</td>
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', fontSize: '0.8rem' }}>
                          {alert.metric_name && (
                            <span><strong>Metric:</strong> {alert.metric_name} ({alert.current_value})</span>
                          )}
                          <span style={{ color: 'var(--text-muted)' }}>
                            Created: {new Date(alert.created).toLocaleString()}
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '2rem', gap: '0.5rem', backgroundColor: 'var(--bg-beige)', borderRadius: '6px', border: '2px dashed var(--border-solid)' }}>
              <Shield size={32} style={{ color: 'var(--primary-mint)' }} />
              <p style={{ fontWeight: 700, color: 'var(--primary-mint)' }}>All Systems Healthy</p>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>No active warnings or critical events detected in Atlas.</p>
            </div>
          )}
        </div>

      </div>

      {/* Secondary section: Network access */}
      <div className="card">
        <div className="card-title">
          <Wifi size={20} /> Network Access Rules
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            These IP whitelist configuration settings control which servers and clients can query your Atlas databases.
          </p>
          {data.public_network_access_detected && (
            <div className="alert-banner alert-banner-high" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Shield size={16} />
              <span style={{ fontSize: '0.85rem', fontWeight: 700 }}>
                CRITICAL NOTICE: Any IP address (0.0.0.0/0) is permitted to authenticate. Please ensure you have strong password policies enabled.
              </span>
            </div>
          )}
          
          <button className="btn btn-secondary" onClick={fetchSummary} style={{ alignSelf: 'flex-start', marginTop: '0.5rem' }}>
            <RefreshCw size={14} /> Sync Atlas Metadata
          </button>
        </div>
      </div>

    </div>
  );
}

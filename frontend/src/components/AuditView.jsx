import React, { useState, useEffect } from 'react';
import { ShieldCheck, RefreshCw, Eye, EyeOff, Search } from 'lucide-react';

export default function AuditView({ backendUrl, apiToken, showNotification }) {
  const [events, setEvents] = useState([]);
  const [limit, setLimit] = useState(50);
  const [loading, setLoading] = useState(false);
  const [expandedEventId, setExpandedEventId] = useState(null);
  const [filterText, setFilterText] = useState('');

  const fetchAuditEvents = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${backendUrl}/api/v1/audit/events?limit=${limit}`, {
        headers: { 'X-API-Token': apiToken }
      });
      if (!response.ok) {
        throw new Error(`Failed to fetch audit events: ${response.statusText}`);
      }
      const data = await response.json();
      setEvents(data.events || []);
    } catch (err) {
      console.error(err);
      showNotification(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAuditEvents();
  }, [backendUrl, apiToken, limit]);

  const toggleExpand = (id) => {
    if (expandedEventId === id) {
      setExpandedEventId(null);
    } else {
      setExpandedEventId(id);
    }
  };

  const filteredEvents = events.filter(event => {
    const term = filterText.toLowerCase();
    if (!term) return true;
    
    const eventType = (event.event_type || '').toLowerCase();
    const eventId = String(event._id || '').toLowerCase();
    const details = JSON.stringify(event).toLowerCase();

    return eventType.includes(term) || eventId.includes(term) || details.includes(term);
  });

  return (
    <div className="card">
      
      {/* View Header with controls */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '2px solid var(--border-light)', paddingBottom: '0.75rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <ShieldCheck size={22} className="header-icon" />
          <h3 style={{ fontSize: '1.25rem' }}>Security Audit Ledger</h3>
        </div>
        
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <div className="settings-input-group" style={{ padding: '0.35rem 0.5rem' }}>
            <Search size={14} style={{ color: 'var(--text-muted)' }} />
            <input
              type="text"
              className="settings-input"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="Filter audits..."
              style={{ width: '130px' }}
            />
          </div>

          <div className="form-group" style={{ flexDirection: 'row', alignItems: 'center', gap: '0.4rem' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)' }}>Row Limit:</span>
            <select 
              className="form-select" 
              value={limit} 
              onChange={(e) => setLimit(parseInt(e.target.value))}
              style={{ padding: '0.25rem 0.5rem', fontSize: '0.85rem' }}
            >
              <option value="25">25</option>
              <option value="50">50</option>
              <option value="100">100</option>
              <option value="200">200</option>
            </select>
          </div>

          <button className="btn btn-secondary btn-icon-only" onClick={fetchAuditEvents} title="Refresh log" disabled={loading}>
            <RefreshCw size={14} className={loading ? 'spinner' : ''} />
          </button>
        </div>
      </div>

      <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
        This page registers and lists critical DBA events (e.g. data queries, index advisor explanations, document updates, and assistant questions) to establish a security posture audit trail.
      </p>

      {/* Events logs container */}
      {loading ? (
        <div className="loader-container">
          <div className="spinner"></div>
          <p style={{ color: 'var(--text-muted)' }}>Loading audit events...</p>
        </div>
      ) : filteredEvents.length > 0 ? (
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th style={{ width: '40px' }}></th>
                <th>Time (Server)</th>
                <th>Event Type</th>
                <th>Record ID</th>
                <th>Metadata Snippet</th>
              </tr>
            </thead>
            <tbody>
              {filteredEvents.map((event) => {
                const isExpanded = expandedEventId === event._id;
                // Format event date
                let timeStr = 'N/A';
                if (event.created_at) {
                  timeStr = new Date(event.created_at).toLocaleString();
                } else if (event.timestamp) {
                  timeStr = new Date(event.timestamp).toLocaleString();
                }

                // Create metadata preview
                const metadataPreview = { ...event };
                delete metadataPreview._id;
                delete metadataPreview.event_type;
                delete metadataPreview.created_at;
                delete metadataPreview.timestamp;
                
                const previewStr = JSON.stringify(metadataPreview);
                const shortPreview = previewStr.length > 70 ? previewStr.substring(0, 70) + '...' : previewStr;

                return (
                  <React.Fragment key={event._id}>
                    <tr>
                      <td>
                        <button className="btn btn-secondary btn-icon-only" onClick={() => toggleExpand(event._id)} title={isExpanded ? "Collapse" : "Expand"}>
                          {isExpanded ? <EyeOff size={12} /> : <Eye size={12} />}
                        </button>
                      </td>
                      <td style={{ whiteSpace: 'nowrap', fontWeight: 600 }}>{timeStr}</td>
                      <td>
                        <span className="badge badge-ok" style={{ textTransform: 'none', fontFamily: 'var(--font-mono)' }}>
                          {event.event_type}
                        </span>
                      </td>
                      <td style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                        {event._id}
                      </td>
                      <td style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                        {shortPreview}
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr>
                        <td colSpan="5" style={{ backgroundColor: 'var(--bg-beige)', padding: '1rem' }}>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Full Event Payload</span>
                            <pre style={{ margin: 0, backgroundColor: 'var(--card-white)' }}>
                              <code style={{ fontSize: '0.8rem' }}>{JSON.stringify(event, null, 2)}</code>
                            </pre>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '3rem', border: '2px dashed var(--border-solid)', borderRadius: '6px', backgroundColor: 'transparent' }}>
          <ShieldCheck size={36} style={{ color: 'var(--border-solid)', marginBottom: '0.5rem' }} />
          <h3>No Audit Events Found</h3>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: '0.25rem' }}>
            There are no recorded audit entries matching your criteria in the system database.
          </p>
        </div>
      )}

    </div>
  );
}

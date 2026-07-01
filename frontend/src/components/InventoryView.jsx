import React, { useState, useEffect } from 'react';
import { Database, Folder, Table, RefreshCw, Key, ShieldAlert } from 'lucide-react';

export default function InventoryView({ backendUrl, apiToken, showNotification, onNavigateToCrud }) {
  const [loadingDbs, setLoadingDbs] = useState(false);
  const [databases, setDatabases] = useState([]);
  const [expandedDb, setExpandedDb] = useState(null);
  const [collections, setCollections] = useState({});
  const [loadingCols, setLoadingCols] = useState(null); // database name

  const [selectedDb, setSelectedDb] = useState(null);
  const [selectedCol, setSelectedCol] = useState(null);
  const [indexes, setIndexes] = useState([]);
  const [loadingIndexes, setLoadingIndexes] = useState(false);

  const fetchDatabases = async () => {
    setLoadingDbs(true);
    try {
      const response = await fetch(`${backendUrl}/api/v1/databases`, {
        headers: { 'X-API-Token': apiToken }
      });
      if (!response.ok) throw new Error('Failed to load databases');
      const data = await response.json();
      setDatabases(data.databases || []);
    } catch (err) {
      console.error(err);
      showNotification('Error fetching databases list', 'error');
    } finally {
      setLoadingDbs(false);
    }
  };

  const fetchCollections = async (dbName) => {
    setLoadingCols(dbName);
    try {
      const response = await fetch(`${backendUrl}/api/v1/databases/${dbName}/collections`, {
        headers: { 'X-API-Token': apiToken }
      });
      if (!response.ok) throw new Error(`Failed to load collections for ${dbName}`);
      const data = await response.json();
      setCollections(prev => ({
        ...prev,
        [dbName]: data.collections || []
      }));
    } catch (err) {
      console.error(err);
      showNotification(`Error fetching collections for ${dbName}`, 'error');
    } finally {
      setLoadingCols(null);
    }
  };

  const fetchIndexes = async (dbName, colName) => {
    setLoadingIndexes(true);
    setIndexes([]);
    try {
      const response = await fetch(`${backendUrl}/api/v1/databases/${dbName}/collections/${colName}/indexes`, {
        headers: { 'X-API-Token': apiToken }
      });
      if (!response.ok) throw new Error('Failed to load collection indexes');
      const data = await response.json();
      setIndexes(data.indexes || []);
    } catch (err) {
      console.error(err);
      showNotification(`Error fetching indexes for ${colName}`, 'error');
    } finally {
      setLoadingIndexes(false);
    }
  };

  useEffect(() => {
    fetchDatabases();
  }, [backendUrl, apiToken]);

  const handleDbClick = (dbName) => {
    if (expandedDb === dbName) {
      setExpandedDb(null);
    } else {
      setExpandedDb(dbName);
      if (!collections[dbName]) {
        fetchCollections(dbName);
      }
    }
  };

  const handleColSelect = (dbName, colName) => {
    setSelectedDb(dbName);
    setSelectedCol(colName);
    fetchIndexes(dbName, colName);
  };

  return (
    <div className="split-pane">
      
      {/* Sidebar - Databases & Collections list */}
      <div className="split-left card" style={{ padding: '1rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '2px solid var(--border-light)', paddingBottom: '0.5rem' }}>
          <h3 style={{ fontSize: '1rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <Database size={16} /> Databases
          </h3>
          <button className="btn btn-secondary btn-icon-only" onClick={fetchDatabases} title="Reload databases" disabled={loadingDbs}>
            <RefreshCw size={12} className={loadingDbs ? 'spinner' : ''} />
          </button>
        </div>

        {loadingDbs && (
          <div style={{ textAlign: 'center', padding: '1rem' }}>
            <div className="spinner" style={{ width: '20px', height: '20px', margin: '0 auto' }}></div>
          </div>
        )}

        <div className="sidebar-list" style={{ overflowY: 'auto', maxHeight: '550px' }}>
          {!loadingDbs && databases.map((db) => {
            const isExpanded = expandedDb === db;
            const cols = collections[db] || [];
            const isColsLoading = loadingCols === db;

            return (
              <div key={db} style={{ display: 'flex', flexDirection: 'column' }}>
                <div 
                  className={`sidebar-item ${selectedDb === db && !selectedCol ? 'active' : ''}`}
                  onClick={() => handleDbClick(db)}
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Database size={14} />
                    <span>{db}</span>
                  </span>
                  <span style={{ fontSize: '0.75rem', opacity: 0.6 }}>
                    {isExpanded ? '▼' : '▶'}
                  </span>
                </div>

                {isExpanded && (
                  <div style={{ paddingLeft: '1rem', borderLeft: '2px solid var(--border-solid)', marginLeft: '0.5rem', display: 'flex', flexDirection: 'column', gap: '0.2rem', marginTop: '0.2rem' }}>
                    {isColsLoading && (
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontStyle: 'italic', padding: '0.2rem' }}>
                        Loading collections...
                      </span>
                    )}
                    
                    {!isColsLoading && cols.length === 0 && (
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontStyle: 'italic', padding: '0.2rem' }}>
                        Empty database
                      </span>
                    )}

                    {!isColsLoading && cols.map((col) => {
                      const isSelected = selectedDb === db && selectedCol === col;
                      return (
                        <div
                          key={col}
                          className={`sidebar-item ${isSelected ? 'active' : ''}`}
                          onClick={() => handleColSelect(db, col)}
                          style={{ padding: '0.4rem 0.6rem', fontSize: '0.85rem' }}
                        >
                          <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                            <Folder size={12} />
                            <span>{col}</span>
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Main Panel - Collection Indexes */}
      <div className="split-right">
        {selectedCol ? (
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignValues: 'center', borderBottom: '2px solid var(--border-light)', paddingBottom: '0.75rem', flexWrap: 'wrap', gap: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Table size={20} className="header-icon" />
                <h3 style={{ fontSize: '1.25rem', color: 'var(--text-dark)' }}>
                  <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>{selectedDb} . </span>
                  {selectedCol}
                </h3>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button className="btn btn-secondary" onClick={() => onNavigateToCrud(selectedDb, selectedCol)}>
                  Browse Documents
                </button>
                <button className="btn btn-secondary btn-icon-only" onClick={() => fetchIndexes(selectedDb, selectedCol)} title="Reload indexes">
                  <RefreshCw size={14} className={loadingIndexes ? 'spinner' : ''} />
                </button>
              </div>
            </div>

            {loadingIndexes ? (
              <div className="loader-container">
                <div className="spinner"></div>
                <p style={{ color: 'var(--text-muted)' }}>Analyzing indexes...</p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                <div>
                  <h4 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <Key size={16} style={{ color: 'var(--primary-mint)' }} /> Collection Indexes ({indexes.length})
                  </h4>
                  
                  <div className="table-container">
                    <table className="table">
                      <thead>
                        <tr>
                          <th>Name</th>
                          <th>Key Pattern</th>
                          <th>Unique / Sparse / Version</th>
                        </tr>
                      </thead>
                      <tbody>
                        {indexes.map((idx) => {
                          const isIdIndex = idx.name === '_id_';
                          return (
                            <tr key={idx.name}>
                              <td style={{ fontWeight: 700, color: isIdIndex ? 'var(--text-muted)' : 'var(--primary-mint)' }}>
                                {idx.name}
                              </td>
                              <td>
                                <pre style={{ padding: '0.25rem 0.5rem', margin: 0, border: '1px solid var(--border-solid)', display: 'inline-block' }}>
                                  <code style={{ fontSize: '0.8rem' }}>{JSON.stringify(idx.key)}</code>
                                </pre>
                              </td>
                              <td>
                                <div style={{ display: 'flex', gap: '0.25rem', flexWrap: 'wrap' }}>
                                  {idx.unique && <span className="badge badge-high" style={{ fontSize: '0.65rem' }}>unique</span>}
                                  {idx.sparse && <span className="badge badge-medium" style={{ fontSize: '0.65rem' }}>sparse</span>}
                                  <span className="badge badge-low" style={{ fontSize: '0.65rem' }}>v{idx.v || 2}</span>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {indexes.length === 1 && indexes[0].name === '_id_' && (
                  <div className="alert-banner alert-banner-medium">
                    <ShieldAlert size={18} style={{ color: 'var(--status-medium)' }} />
                    <div>
                      <p style={{ fontWeight: 700, fontSize: '0.9rem' }}>Only Default Primary Index Found</p>
                      <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                        This collection only has the default <code>_id</code> index. If this collection receives heavy query traffic on other fields, performance might be suboptimal. Use the <strong>Query Advisor</strong> to review query workloads.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '400px', border: '2px dashed var(--border-solid)', backgroundColor: 'transparent' }}>
            <Database size={48} style={{ color: 'var(--border-solid)', marginBottom: '1rem' }} />
            <h3 style={{ color: 'var(--text-muted)', fontWeight: 600 }}>Explore Database Schema</h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', maxWidth: '350px', textAlign: 'center', marginTop: '0.25rem' }}>
              Select a database on the left and choose a collection to inspect its indexing configuration.
            </p>
          </div>
        )}
      </div>

    </div>
  );
}

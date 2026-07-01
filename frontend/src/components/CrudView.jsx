import React, { useState, useEffect } from 'react';
import { Database, FolderOpen, FileText, Plus, Edit2, Trash2, ArrowLeft, ArrowRight, RefreshCw, X, Save, Search } from 'lucide-react';

export default function CrudView({ backendUrl, apiToken, showNotification, initialDatabase = '', initialCollection = '' }) {
  const [db, setDb] = useState(initialDatabase);
  const [collection, setCollection] = useState(initialCollection);
  const [limit, setLimit] = useState(10);
  const [skip, setSkip] = useState(0);
  
  const [documents, setDocuments] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(false);

  // Dropdown lists and search states
  const [dbList, setDbList] = useState([]);
  const [colList, setColList] = useState([]);
  const [searchId, setSearchId] = useState('');

  // Modal States
  const [modalType, setModalType] = useState(null); // 'create' or 'edit'
  const [currentDocId, setCurrentDocId] = useState(null);
  
  // Form States
  const [jsonInput, setJsonInput] = useState('{\n  \n}');
  const [patchSetInput, setPatchSetInput] = useState('{\n  \n}');
  const [patchUnsetInput, setPatchUnsetInput] = useState('[\n  \n]');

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

  const fetchDocuments = async () => {
    if (limit === 0) {
      setDocuments([]);
      setTotalCount(0);
      return;
    }
    if (!db || !collection) {
      return;
    }
    setLoading(true);
    try {
      if (searchId.trim()) {
        const response = await fetch(`${backendUrl}/api/v1/crud/${db}/${collection}/${searchId.trim()}`, {
          headers: { 'X-API-Token': apiToken }
        });
        if (!response.ok) {
          throw new Error(`Failed to find document by ID: ${response.statusText}`);
        }
        const data = await response.json();
        if (data.document) {
          setDocuments([data.document]);
          setTotalCount(1);
        } else {
          setDocuments([]);
          setTotalCount(0);
          showNotification(`Document with ID ${searchId} not found`, 'info');
        }
      } else {
        const response = await fetch(`${backendUrl}/api/v1/crud/${db}/${collection}?limit=${limit}&skip=${skip}`, {
          headers: { 'X-API-Token': apiToken }
        });
        if (!response.ok) {
          throw new Error(`Failed to fetch documents: ${response.statusText}`);
        }
        const data = await response.json();
        setDocuments(data.documents || []);
        setTotalCount(data.documents ? data.documents.length : 0);
      }
    } catch (err) {
      console.error(err);
      showNotification(err.message, 'error');
      setDocuments([]);
      setTotalCount(0);
    } finally {
      setLoading(false);
    }
  };

  // Fetch db list on mount/auth config changes
  useEffect(() => {
    fetchDbList();
  }, [backendUrl, apiToken]);

  // Handle drilldowns from DB Inventory or main workspace navigation
  useEffect(() => {
    const loadInitial = async () => {
      if (initialDatabase) {
        setDb(initialDatabase);
        try {
          const response = await fetch(`${backendUrl}/api/v1/databases/${initialDatabase}/collections`, {
            headers: { 'X-API-Token': apiToken }
          });
          if (response.ok) {
            const data = await response.json();
            const cols = data.collections || [];
            setColList(cols);
            if (initialCollection && cols.includes(initialCollection)) {
              setCollection(initialCollection);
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
  }, [initialDatabase, initialCollection, backendUrl, apiToken]);

  const handleDbChange = (dbName) => {
    setDb(dbName);
    setCollection('');
    setColList([]);
    setDocuments([]);
    setTotalCount(0);
    setSkip(0);
    setSearchId('');
    if (dbName) {
      fetchColList(dbName);
    }
  };

  // Handle triggers
  const handleSearch = (e) => {
    if (e) e.preventDefault();
    setSkip(0);
    fetchDocuments();
  };

  useEffect(() => {
    fetchDocuments();
  }, [skip, limit]);

  const handleCreateDocument = async () => {
    try {
      const parsedDoc = JSON.parse(jsonInput);
      const response = await fetch(`${backendUrl}/api/v1/crud/${db}/${collection}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-API-Token': apiToken
        },
        body: JSON.stringify({ document: parsedDoc })
      });

      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.detail || 'Failed to insert document');
      }

      showNotification('Document inserted successfully', 'success');
      setModalType(null);
      fetchDocuments();
    } catch (err) {
      console.error(err);
      showNotification(err.message, 'error');
    }
  };

  const handleUpdateDocument = async () => {
    try {
      let setFields = {};
      let unsetFields = [];

      const setTrimmed = patchSetInput.trim();
      if (setTrimmed && setTrimmed !== '{}') {
        setFields = JSON.parse(setTrimmed);
      }

      const unsetTrimmed = patchUnsetInput.trim();
      if (unsetTrimmed && unsetTrimmed !== '[]') {
        unsetFields = JSON.parse(unsetTrimmed);
        if (!Array.isArray(unsetFields)) {
          throw new Error('Unset fields must be a JSON array of strings');
        }
      }

      const response = await fetch(`${backendUrl}/api/v1/crud/${db}/${collection}/${currentDocId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'X-API-Token': apiToken
        },
        body: JSON.stringify({
          set: setFields,
          unset: unsetFields
        })
      });

      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.detail || 'Failed to update document');
      }

      showNotification('Document updated successfully', 'success');
      setModalType(null);
      fetchDocuments();
    } catch (err) {
      console.error(err);
      showNotification(err.message, 'error');
    }
  };

  const handleDeleteDocument = async (docId) => {
    if (!window.confirm(`Are you sure you want to permanently delete document: ${docId}?`)) {
      return;
    }

    try {
      const response = await fetch(`${backendUrl}/api/v1/crud/${db}/${collection}/${docId}`, {
        method: 'DELETE',
        headers: { 'X-API-Token': apiToken }
      });

      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.detail || 'Failed to delete document');
      }

      showNotification('Document deleted successfully', 'success');
      fetchDocuments();
    } catch (err) {
      console.error(err);
      showNotification(err.message, 'error');
    }
  };

  const openEditModal = (doc) => {
    const docId = doc._id || '';
    setCurrentDocId(docId);
    setPatchSetInput('{\n  \n}');
    setPatchUnsetInput('[\n  \n]');
    setModalType('edit');
  };

  const openCreateModal = () => {
    setJsonInput('{\n  \n}');
    setModalType('create');
  };

  // Helper pagination logic
  const pageStart = skip + 1;
  const pageEnd = skip + documents.length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      
      {/* Parameter Selection Bar */}
      <div className="card">
        <form onSubmit={handleSearch} style={{ display: 'flex', gap: '1rem', alignItems: 'flex-end', flexWrap: 'wrap', width: '100%' }}>
          
          <div className="form-group" style={{ flex: 1, minWidth: '160px' }}>
            <label className="form-label">Database</label>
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

          <div className="form-group" style={{ flex: 1, minWidth: '160px' }}>
            <label className="form-label">Collection</label>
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

          <div className="form-group" style={{ flex: 1.2, minWidth: '220px' }}>
            <label className="form-label">Search by ID (Optional)</label>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <input 
                type="text" 
                className="form-input" 
                value={searchId} 
                onChange={(e) => setSearchId(e.target.value)} 
                placeholder="e.g. 5a9427648b0beebeb69579e7"
                style={{ width: '100%', paddingRight: '2rem' }}
              />
              {searchId && (
                <button 
                  type="button" 
                  onClick={() => setSearchId('')} 
                  style={{ position: 'absolute', right: '0.5rem', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
                >
                  <X size={14} />
                </button>
              )}
            </div>
          </div>

          <div className="form-group" style={{ width: '80px' }}>
            <label className="form-label">Limit</label>
            <input 
              type="number" 
              className="form-input" 
              value={limit} 
              onChange={(e) => setLimit(Math.max(0, parseInt(e.target.value) ?? 10))} 
              min="0" 
              max="100" 
            />
          </div>

          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button type="submit" className="btn btn-primary" style={{ padding: '0.6rem 1.25rem' }}>
              Query Collection
            </button>
            
            {db && collection && (
              <button 
                type="button" 
                className="btn btn-secondary" 
                onClick={openCreateModal}
                style={{ padding: '0.6rem 1.25rem' }}
              >
                <Plus size={16} /> Insert Doc
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Main Results Board */}
      {limit === 0 ? (
        <div style={{ minHeight: '200px' }}></div>
      ) : loading ? (
        <div className="card loader-container">
          <div className="spinner"></div>
          <p style={{ color: 'var(--text-muted)' }}>Retrieving Mongo Collection Documents...</p>
        </div>
      ) : documents.length > 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          
          {/* Header count info & pagination control */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: 'var(--card-white)', padding: '0.75rem 1.25rem', borderRadius: '6px', border: '2px solid var(--border-solid)' }}>
            <span style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-muted)' }}>
              Showing documents {pageStart} - {pageEnd}
            </span>
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              <button 
                className="btn btn-secondary btn-icon-only" 
                onClick={() => setSkip(prev => Math.max(0, prev - limit))}
                disabled={skip === 0}
              >
                <ArrowLeft size={14} />
              </button>
              <span style={{ fontSize: '0.85rem', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
                Skip: {skip}
              </span>
              <button 
                className="btn btn-secondary btn-icon-only" 
                onClick={() => setSkip(prev => prev + limit)}
                disabled={documents.length < limit}
              >
                <ArrowRight size={14} />
              </button>
            </div>
          </div>

          {/* Document list */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {documents.map((doc, index) => {
              const docId = doc._id || `idx-${index}`;
              return (
                <div key={docId} className="card" style={{ padding: '1.25rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-light)', paddingBottom: '0.5rem', marginBottom: '0.75rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--primary-mint)' }}>
                      <FileText size={16} />
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.85rem', fontWeight: 700 }}>
                        ID: {typeof doc._id === 'object' ? JSON.stringify(doc._id) : String(doc._id)}
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <button className="btn btn-secondary" onClick={() => openEditModal(doc)} style={{ padding: '0.3rem 0.6rem', fontSize: '0.8rem' }}>
                        <Edit2 size={12} /> Edit Field
                      </button>
                      <button className="btn btn-danger" onClick={() => handleDeleteDocument(docId)} style={{ padding: '0.3rem 0.6rem', fontSize: '0.8rem' }}>
                        <Trash2 size={12} /> Delete
                      </button>
                    </div>
                  </div>
                  <pre style={{ margin: 0, overflowX: 'auto', backgroundColor: '#FAF9F6' }}>
                    <code style={{ fontSize: '0.85rem', lineHeight: '1.4' }}>{JSON.stringify(doc, null, 2)}</code>
                  </pre>
                </div>
              );
            })}
          </div>

        </div>
      ) : (
        <div className="card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '350px', border: '2px dashed var(--border-solid)', backgroundColor: 'transparent' }}>
          <FolderOpen size={48} style={{ color: 'var(--border-solid)', marginBottom: '1rem' }} />
          {db && collection ? (
            <>
              <h3>No Documents Found</h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: '0.25rem' }}>
                The collection <code>{db}.{collection}</code> is empty or does not exist.
              </p>
            </>
          ) : (
            <>
              <h3>Collection Browser Panel</h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', maxWidth: '350px', textAlign: 'center', marginTop: '0.25rem' }}>
                Select a database and input a collection name to view, edit, and maintain documents.
              </p>
            </>
          )}
        </div>
      )}

      {/* CREATE MODAL */}
      {modalType === 'create' && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <span className="modal-title">Insert New MongoDB Document</span>
              <button className="btn btn-secondary btn-icon-only" onClick={() => setModalType(null)}>
                <X size={16} />
              </button>
            </div>
            
            <div className="form-group">
              <label className="form-label">Document content (JSON)</label>
              <textarea 
                className="form-textarea" 
                value={jsonInput} 
                onChange={(e) => setJsonInput(e.target.value)}
                style={{ height: '250px' }}
                placeholder='{
  "name": "Acme Corp",
  "status": "active",
  "tags": ["premium", "b2b"]
}'
              />
            </div>

            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setModalType(null)}>
                Cancel
              </button>
              <button className="btn btn-primary" onClick={handleCreateDocument}>
                <Save size={14} /> Insert Document
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EDIT MODAL */}
      {modalType === 'edit' && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <span className="modal-title" style={{ fontSize: '1.05rem' }}>Edit Doc: {currentDocId}</span>
              <button className="btn btn-secondary btn-icon-only" onClick={() => setModalType(null)}>
                <X size={16} />
              </button>
            </div>

            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              Specify the fields to update or remove from the document database representation.
            </p>
            
            <div className="form-group">
              <label className="form-label">Set Fields ($set JSON)</label>
              <textarea 
                className="form-textarea" 
                value={patchSetInput} 
                onChange={(e) => setPatchSetInput(e.target.value)}
                style={{ height: '120px' }}
                placeholder='{
  "status": "inactive",
  "updated_by": "dba-system"
}'
              />
            </div>

            <div className="form-group">
              <label className="form-label">Unset Fields (JSON String Array)</label>
              <textarea 
                className="form-textarea" 
                value={patchUnsetInput} 
                onChange={(e) => setPatchUnsetInput(e.target.value)}
                style={{ height: '80px' }}
                placeholder='[
  "temp_token", "archived"
]'
              />
            </div>

            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setModalType(null)}>
                Cancel
              </button>
              <button className="btn btn-primary" onClick={handleUpdateDocument}>
                <Save size={14} /> Commit Changes
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

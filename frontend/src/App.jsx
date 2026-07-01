import React, { useState, useEffect } from 'react';
import {
  LayoutDashboard,
  Database,
  Cpu,
  FolderOpen,
  Bot,
  ShieldCheck,
  Settings,
  Info,
  CheckCircle,
  AlertCircle
} from 'lucide-react';

// View Imports
import DashboardView from './components/DashboardView';
import InventoryView from './components/InventoryView';
import QueryAdvisorView from './components/QueryAdvisorView';
import CrudView from './components/CrudView';
import AssistantView from './components/AssistantView';
import AuditView from './components/AuditView';
import AtlasApiView from './components/AtlasApiView';

export default function App() {
  // Global Settings State
  const [backendUrl, setBackendUrl] = useState('http://localhost:8000');
  const [apiToken, setApiToken] = useState('dev');

  // Navigation State
  const [activeTab, setActiveTab] = useState('dashboard');

  // Shared selection context (e.g., when jumping from inventory collection list to CRUD browser)
  const [selectedDb, setSelectedDb] = useState('');
  const [selectedCol, setSelectedCol] = useState('');

  // Toast Notification State
  const [notification, setNotification] = useState(null);

  const showNotification = (message, type = 'info') => {
    setNotification({ message, type });
  };

  useEffect(() => {
    if (notification) {
      const timer = setTimeout(() => {
        setNotification(null);
      }, 3500);
      return () => clearTimeout(timer);
    }
  }, [notification]);

  const handleNavigateToCrud = (dbName, colName) => {
    setSelectedDb(dbName);
    setSelectedCol(colName);
    setActiveTab('crud');
    showNotification(`Switched context to CRUD: ${dbName}.${colName}`, 'info');
  };

  return (
    <>
      {/* Top Banner Navigation Bar */}
      <header className="header">
        <div className="header-title-group">
          <Database size={24} className="header-icon" />
          <h1 className="header-title">AI DBA Assistant</h1>
          <span className="header-version">For MongoDB Atlas</span>
        </div>

        {/* Global Connection Controls */}
        <div className="settings-bar">
          <div className="settings-input-group">
            <label>Backend URL</label>
            <input
              type="text"
              className="settings-input"
              value={backendUrl}
              onChange={(e) => setBackendUrl(e.target.value)}
              placeholder="http://localhost:8000"
              style={{ width: '170px' }}
            />
          </div>
          <div className="settings-input-group">
            <label>API Token</label>
            <input
              type="password"
              className="settings-input"
              value={apiToken}
              onChange={(e) => setApiToken(e.target.value)}
              placeholder="dev"
              style={{ width: '80px' }}
            />
          </div>
        </div>
      </header>

      {/* Tab Navigation */}
      <nav className="nav-tabs">
        <button
          className={`nav-tab ${activeTab === 'dashboard' ? 'active' : ''}`}
          onClick={() => setActiveTab('dashboard')}
        >
          <LayoutDashboard size={16} />
          <span>Dashboard</span>
        </button>
        <button
          className={`nav-tab ${activeTab === 'inventory' ? 'active' : ''}`}
          onClick={() => setActiveTab('inventory')}
        >
          <Database size={16} />
          <span>DB Inventory</span>
        </button>
        <button
          className={`nav-tab ${activeTab === 'query' ? 'active' : ''}`}
          onClick={() => setActiveTab('query')}
        >
          <Cpu size={16} />
          <span>Query Advisor</span>
        </button>
        <button
          className={`nav-tab ${activeTab === 'crud' ? 'active' : ''}`}
          onClick={() => setActiveTab('crud')}
        >
          <FolderOpen size={16} />
          <span>Data Browser (CRUD)</span>
        </button>
        <button
          className={`nav-tab ${activeTab === 'assistant' ? 'active' : ''}`}
          onClick={() => setActiveTab('assistant')}
        >
          <Bot size={16} />
          <span>AI Chat</span>
        </button>
        <button
          className={`nav-tab ${activeTab === 'atlas-api' ? 'active' : ''}`}
          onClick={() => setActiveTab('atlas-api')}
        >
          <Settings size={16} />
          <span>Atlas API</span>
        </button>
        <button
          className={`nav-tab ${activeTab === 'audit' ? 'active' : ''}`}
          onClick={() => setActiveTab('audit')}
        >
          <ShieldCheck size={16} />
          <span>Audits</span>
        </button>
      </nav>

      {/* Workspace Display Area */}
      <main className="workspace">
        <div style={{ display: activeTab === 'dashboard' ? 'block' : 'none' }}>
          <DashboardView
            backendUrl={backendUrl}
            apiToken={apiToken}
            showNotification={showNotification}
          />
        </div>
        <div style={{ display: activeTab === 'inventory' ? 'block' : 'none' }}>
          <InventoryView
            backendUrl={backendUrl}
            apiToken={apiToken}
            showNotification={showNotification}
            onNavigateToCrud={handleNavigateToCrud}
          />
        </div>
        <div style={{ display: activeTab === 'query' ? 'block' : 'none' }}>
          <QueryAdvisorView
            backendUrl={backendUrl}
            apiToken={apiToken}
            showNotification={showNotification}
            defaultDatabase={selectedDb}
            defaultCollection={selectedCol}
          />
        </div>
        <div style={{ display: activeTab === 'crud' ? 'block' : 'none' }}>
          <CrudView
            backendUrl={backendUrl}
            apiToken={apiToken}
            showNotification={showNotification}
            initialDatabase={selectedDb}
            initialCollection={selectedCol}
          />
        </div>
        <div style={{ display: activeTab === 'assistant' ? 'block' : 'none' }}>
          <AssistantView
            backendUrl={backendUrl}
            apiToken={apiToken}
            showNotification={showNotification}
          />
        </div>
        <div style={{ display: activeTab === 'audit' ? 'block' : 'none' }}>
          <AuditView
            backendUrl={backendUrl}
            apiToken={apiToken}
            showNotification={showNotification}
          />
        </div>
        <div style={{ display: activeTab === 'atlas-api' ? 'block' : 'none' }}>
          <AtlasApiView
            backendUrl={backendUrl}
            apiToken={apiToken}
            showNotification={showNotification}
          />
        </div>
      </main>

      {/* Toast Notification Banner */}
      {notification && (
        <div
          className="notification-banner"
          style={{
            borderLeft: `4px solid ${notification.type === 'success' ? '#2E6F4A' :
              notification.type === 'error' ? '#D45B4B' : '#4A8FA3'
              }`
          }}
        >
          {notification.type === 'success' && <CheckCircle size={16} style={{ color: '#2E6F4A' }} />}
          {notification.type === 'error' && <AlertCircle size={16} style={{ color: '#D45B4B' }} />}
          {notification.type === 'info' && <Info size={16} style={{ color: '#4A8FA3' }} />}
          <span>{notification.message}</span>
        </div>
      )}
    </>
  );
}

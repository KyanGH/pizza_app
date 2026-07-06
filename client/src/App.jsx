import { useState } from 'react';
import CustomerView from './views/CustomerView.jsx';
import EmployeeView from './views/EmployeeView.jsx';
import DeliveryView from './views/DeliveryView.jsx';

const TABS = [
  { id: 'customer', label: '🛒 Customer' },
  { id: 'employee', label: '👨‍🍳 Employee' },
  { id: 'delivery', label: '🚚 Delivery' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState('customer');

  return (
    <div className="app">
      <header className="app-header">
        <div className="header-brand">🍕 Pizza Ordering System</div>
        <nav className="header-nav">
          {TABS.map(tab => (
            <button
              key={tab.id}
              className={`nav-btn ${activeTab === tab.id ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="app-main">
        {activeTab === 'customer' && <CustomerView />}
        {activeTab === 'employee' && <EmployeeView />}
        {activeTab === 'delivery' && <DeliveryView />}
      </main>
    </div>
  );
}

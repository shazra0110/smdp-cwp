const API_BASE = 'http://localhost:5000/api';

let authToken = localStorage.getItem('authToken');
let user = JSON.parse(localStorage.getItem('user') || '{}');
let trendChart = null;
let typeChart = null;

let isEditingUser = false;
let editingUserEmail = '';

// Check authentication
window.addEventListener('DOMContentLoaded', () => {
    if (!authToken) {
        window.location.href = 'login.html';
        return;
    }

    if (user.name) {
        document.getElementById('sidebar-name').textContent = user.name;
    }

    const form = document.getElementById('userForm');
    if (form) {
        form.addEventListener('submit', async (e) => {
            e.preventDefault();

            const email = document.getElementById('userEmail').value;
            const name = document.getElementById('userName').value;
            const role = document.getElementById('userRole').value;

            try {
                const method = isEditingUser ? 'PUT' : 'POST';
                const url = isEditingUser ? `${API_BASE}/admin/users/${editingUserEmail}` : `${API_BASE}/admin/users`;

                const response = await fetch(url, {
                    method: method,
                    headers: {
                        'Authorization': `Bearer ${authToken}`,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({ email, name, role })
                });

                if (response.ok) {
                    closeUserModal();
                    loadUsers();
                    loadDashboard();
                } else {
                    let errorMessage = 'Failed to save user';
                    try {
                        const data = await response.json();
                        if (data.error) errorMessage = data.error;
                    } catch (e) {
                        console.error('Non-JSON response from server:', e);
                    }
                    alert(errorMessage);
                }
            } catch (err) {
                console.error('Fetch error:', err);
                alert(`Error saving user: ${err.message || 'Check console for details'}`);
            }
        });
    }

    loadSection('dashboard', document.querySelector('.nav-item.active'));
});

function openUserModal() {
    isEditingUser = false;
    document.getElementById('userModalTitle').textContent = 'Add User';
    document.getElementById('userForm').reset();
    document.getElementById('userEmail').disabled = false;
    document.getElementById('userModal').style.display = 'flex';
}

function closeUserModal() {
    document.getElementById('userModal').style.display = 'none';
}

function editUser(email, name, role) {
    isEditingUser = true;
    editingUserEmail = email;
    document.getElementById('userModalTitle').textContent = 'Edit User';
    document.getElementById('userEmail').value = email;
    document.getElementById('userEmail').disabled = true;
    document.getElementById('userName').value = name;
    document.getElementById('userRole').value = role;
    document.getElementById('userModal').style.display = 'flex';
}

async function deleteUser(email) {
    if (!confirm(`Are you sure you want to delete user ${email}?`)) return;

    try {
        const response = await fetch(`${API_BASE}/admin/users/${email}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${authToken}` }
        });

        if (response.ok) {
            loadUsers();
            loadDashboard(); // Update stats
        } else {
            const data = await response.json();
            alert(data.error || 'Failed to delete user');
        }
    } catch (err) {
        console.error(err);
        alert('Error deleting user');
    }
}

function toggleSidebar() {
    document.getElementById('sidebar').classList.toggle('open');
}

function loadSection(sectionName, element = null) {
    // Hide all sections
    document.querySelectorAll('.section').forEach(s => {
        s.classList.remove('active');
        s.style.opacity = '0';
    });

    // Remove active class from all nav items
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

    // Show selected section
    const sec = document.getElementById(sectionName);
    sec.classList.add('active');
    setTimeout(() => sec.style.opacity = '1', 50);

    if (element) {
        element.classList.add('active');
    }

    // Close sidebar on mobile
    if (window.innerWidth <= 1024) {
        document.getElementById('sidebar').classList.remove('open');
    }

    // Update Page Title
    const titles = {
        'dashboard': 'System Overview',
        'meters': 'Meter Management',
        'users': 'User Directory',
        'readings': 'IoT Data Log',
        'alerts': 'System Alerts',
        'analytics': 'Advanced Analytics',
        'settings': 'System Configuration'
    };
    document.getElementById('page-title').textContent = titles[sectionName] || 'Admin Dashboard';

    // Load data
    switch (sectionName) {
        case 'dashboard':
            loadDashboard();
            break;
        case 'meters':
            loadMeters();
            break;
        case 'users':
            loadUsers();
            break;
        case 'readings':
            loadReadings();
            break;
        case 'alerts':
            loadAlerts();
            break;
        case 'analytics':
            loadAnalytics();
            break;
    }
}

function refreshDashboard() {
    loadDashboard();
}

async function loadDashboard() {
    try {
        const response = await fetch(`${API_BASE}/admin/dashboard`, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });
        const data = await response.json();

        document.getElementById('stat-meters').textContent = data.total_meters;
        document.getElementById('stat-active').textContent = data.active_meters;
        document.getElementById('stat-users').textContent = data.total_users;
        document.getElementById('stat-consumption').textContent = data.total_consumption.toFixed(2);
    } catch (error) {
        console.error('Error loading dashboard:', error);
    }
}

async function loadMeters() {
    const tbody = document.getElementById('meters-tbody');
    try {
        const response = await fetch(`${API_BASE}/admin/meters`, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });
        const meters = await response.json();

        tbody.innerHTML = '';

        if (meters.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6"><div class="no-data">No meters found</div></td></tr>';
            return;
        }

        meters.forEach(meter => {
            const row = tbody.insertRow();
            row.innerHTML = `
                <td style="font-weight:600; color:var(--primary-color);">${meter.id}</td>
                <td>${meter.location}</td>
                <td style="text-transform:capitalize;">${meter.type}</td>
                <td><span class="badge ${meter.status === 'active' ? 'badge-success' : 'badge-danger'}">${meter.status.toUpperCase()}</span></td>
                <td>${meter.installed_date}</td>
                <td>
                    <button class="icon-button" style="display:inline-flex;" title="Edit"><i class="fas fa-edit"></i></button>
                    <button class="icon-button" style="display:inline-flex; color:var(--danger-color);" title="Delete"><i class="fas fa-trash"></i></button>
                </td>
            `;
        });
    } catch (error) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; color:red;">Failed to load meters</td></tr>';
    }
}

async function loadUsers() {
    const tbody = document.getElementById('users-tbody');
    try {
        const response = await fetch(`${API_BASE}/admin/users`, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });
        const users = await response.json();

        tbody.innerHTML = '';

        if (users.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5"><div class="no-data">No users found</div></td></tr>';
            return;
        }

        users.forEach(u => {
            const row = tbody.insertRow();
            row.innerHTML = `
                <td style="font-family:monospace; color:#64748b;">${u.id}</td>
                <td style="font-weight:600;">${u.name}</td>
                <td>${u.email}</td>
                <td><span class="badge ${u.role === 'admin' ? 'badge-primary' : 'badge-secondary'}">${u.role.toUpperCase()}</span></td>
                <td>
                    <button class="icon-button" style="display:inline-flex;" title="Edit" onclick="editUser('${u.email}', '${u.name}', '${u.role}')"><i class="fas fa-edit"></i></button>
                    <button class="icon-button" style="display:inline-flex; color:var(--danger-color);" title="Disable" onclick="deleteUser('${u.email}')"><i class="fas fa-trash"></i></button>
                </td>
            `;
        });
    } catch (error) {
        tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; color:red;">Failed to load users</td></tr>';
    }
}

async function loadReadings() {
    const tbody = document.getElementById('readings-tbody');
    try {
        const response = await fetch(`${API_BASE}/admin/readings`, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });
        const readings = await response.json();

        tbody.innerHTML = '';

        if (readings.length === 0) {
            tbody.innerHTML = '<tr><td colspan="4"><div class="no-data">No data logs found</div></td></tr>';
            return;
        }

        readings.slice(0, 100).forEach(reading => {
            const row = tbody.insertRow();
            row.innerHTML = `
                <td style="font-weight:600;">${reading.meter_id}</td>
                <td>
                    <div>${new Date(reading.timestamp).toLocaleDateString()}</div>
                    <div style="font-size:12px; color:#64748b;">${new Date(reading.timestamp).toLocaleTimeString()}</div>
                </td>
                <td style="font-weight:600;">${reading.value.toFixed(2)}</td>
                <td><span class="badge badge-secondary">${reading.unit}</span></td>
            `;
        });
    } catch (error) {
        tbody.innerHTML = '<tr><td colspan="4" style="text-align:center; color:red;">Failed to load readings</td></tr>';
    }
}

async function filterReadings() {
    const meterId = document.getElementById('meter-filter').value.trim();
    const tbody = document.getElementById('readings-tbody');
    tbody.innerHTML = '<tr><td colspan="4"><div class="loading-spinner"><div class="spinner"></div></div></td></tr>';

    try {
        const url = meterId ? `${API_BASE}/admin/readings?meter_id=${meterId}` : `${API_BASE}/admin/readings`;
        const response = await fetch(url, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });
        const readings = await response.json();

        tbody.innerHTML = '';

        if (readings.length === 0) {
            tbody.innerHTML = '<tr><td colspan="4"><div class="no-data">No matches found for that meter ID.</div></td></tr>';
            return;
        }

        readings.forEach(reading => {
            const row = tbody.insertRow();
            row.innerHTML = `
                <td style="font-weight:600;">${reading.meter_id}</td>
                <td>
                    <div>${new Date(reading.timestamp).toLocaleDateString()}</div>
                    <div style="font-size:12px; color:#64748b;">${new Date(reading.timestamp).toLocaleTimeString()}</div>
                </td>
                <td style="font-weight:600;">${reading.value.toFixed(2)}</td>
                <td><span class="badge badge-secondary">${reading.unit}</span></td>
            `;
        });
    } catch (error) {
        tbody.innerHTML = '<tr><td colspan="4" style="text-align:center; color:red;">Error filtering readings</td></tr>';
    }
}

async function loadAlerts() {
    const container = document.getElementById('alerts-list');
    try {
        const response = await fetch(`${API_BASE}/admin/alerts`, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });
        const alerts = await response.json();

        container.innerHTML = '';

        if (alerts.length === 0) {
            container.innerHTML = `
                <div class="no-data">
                    <i class="fas fa-check-circle fa-3x" style="color:#10b981; margin-bottom:15px;"></i>
                    <p>All systems normal. No active alerts.</p>
                </div>`;
            return;
        }

        alerts.forEach(alert => {
            let colorClass = alert.resolved ? 'success' : 'danger';
            let icon = alert.resolved ? 'fa-check-circle' : 'fa-exclamation-triangle';

            const alertHTML = `
                <div class="list-item ${colorClass}">
                    <div class="item-icon">
                        <i class="fas ${icon} fa-lg text-${colorClass}"></i>
                    </div>
                    <div class="item-content">
                        <div class="item-header">
                            <span class="item-title">${alert.type.toUpperCase()} | <span style="font-family:monospace;">${alert.meter_id}</span></span>
                            <span class="item-time">${new Date(alert.timestamp).toLocaleString()}</span>
                        </div>
                        <div class="item-desc">${alert.message}</div>
                        <div style="margin-top:8px;">
                            <span class="badge badge-${colorClass}">${alert.resolved ? 'RESOLVED' : 'ACTIVE - REQUIRES ACTION'}</span>
                        </div>
                    </div>
                </div>
            `;
            container.insertAdjacentHTML('beforeend', alertHTML);
        });

    } catch (error) {
        container.innerHTML = '<div style="color:red; padding:20px;">Failed to load alerts</div>';
    }
}

async function loadAnalytics() {
    // Generate dummy data for Admin analytics

    // Trend Chart
    const trendCtx = document.getElementById('admin-trend-chart');
    if (trendChart) trendChart.destroy();
    trendChart = new Chart(trendCtx, {
        type: 'line',
        data: {
            labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
            datasets: [{
                label: 'Total kW/h',
                data: [420, 450, 430, 480, 520, 500, 410],
                borderColor: '#8b5cf6',
                backgroundColor: 'rgba(139, 92, 246, 0.1)',
                borderWidth: 3,
                fill: true,
                tension: 0.3
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: { beginAtZero: true, grid: { borderDash: [5, 5] } },
                x: { grid: { display: false } }
            }
        }
    });

    // Type Distribution Chart
    const typeCtx = document.getElementById('admin-type-chart');
    if (typeChart) typeChart.destroy();
    typeChart = new Chart(typeCtx, {
        type: 'pie',
        data: {
            labels: ['Electricity', 'Water', 'Gas'],
            datasets: [{
                data: [60, 30, 10],
                backgroundColor: ['#3b82f6', '#0ea5e9', '#f59e0b'],
                borderWidth: 0
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'bottom' }
            }
        }
    });
}

function logout() {
    localStorage.removeItem('authToken');
    localStorage.removeItem('user');
    window.location.href = 'login.html';
}

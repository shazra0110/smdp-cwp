const API_BASE = 'http://localhost:5000/api';

let authToken = localStorage.getItem('authToken');
let user = JSON.parse(localStorage.getItem('user') || '{}');
let usageChart = null;
let pieChart = null;
let barChart = null;

// Check authentication
window.addEventListener('DOMContentLoaded', () => {
    if (!authToken) {
        window.location.href = 'login.html';
        return;
    }

    // Set user info
    if (user.name) {
        document.getElementById('sidebar-name').textContent = user.name;
        document.getElementById('sidebar-avatar').textContent = user.name.charAt(0).toUpperCase();
        document.getElementById('profile-name').value = user.name;
    }
    if (user.email) {
        document.getElementById('profile-email').value = user.email;
    }

    loadSection('dashboard', document.querySelector('.nav-item.active'));
});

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
        'dashboard': 'Dashboard',
        'meter': 'My Meter Details',
        'readings': 'Usage History',
        'alerts': 'My Alerts',
        'analytics': 'Analytics & Reports',
        'profile': 'Profile & Settings',
        'support': 'Support & Help'
    };
    document.getElementById('page-title').textContent = titles[sectionName] || 'Dashboard';

    // Load data
    switch (sectionName) {
        case 'dashboard':
            loadDashboard();
            break;
        case 'meter':
            loadMeter();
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
        const response = await fetch(`${API_BASE}/user/dashboard`, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });
        const data = await response.json();

        // Count up animation wrapper
        document.getElementById('today-consumption').textContent = data.today_consumption + ' ' + (data.meter?.type === 'electricity' ? 'kWh' : 'm³');
        document.getElementById('avg-consumption').textContent = data.avg_consumption + ' ' + (data.meter?.type === 'electricity' ? 'kWh' : 'm³');
        document.getElementById('total-readings').textContent = data.total_readings;

        await loadReadingsForChart();
    } catch (error) {
        console.error('Error loading dashboard:', error);
    }
}

async function loadReadingsForChart() {
    try {
        const response = await fetch(`${API_BASE}/user/readings`, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });
        const readings = await response.json();

        const dateMap = {};
        readings.forEach(reading => {
            const date = new Date(reading.timestamp).toLocaleDateString();
            if (!dateMap[date]) dateMap[date] = 0;
            dateMap[date] += reading.value;
        });

        const dates = Object.keys(dateMap).sort().slice(-7); // Last 7 days
        const values = dates.map(date => dateMap[date]);

        const ctx = document.getElementById('usage-chart');
        if (usageChart) usageChart.destroy();

        usageChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: dates,
                datasets: [{
                    label: 'Daily Usage',
                    data: values,
                    borderColor: '#3b82f6',
                    backgroundColor: 'rgba(59, 130, 246, 0.1)',
                    borderWidth: 3,
                    pointBackgroundColor: '#fff',
                    pointBorderColor: '#3b82f6',
                    pointBorderWidth: 2,
                    pointRadius: 4,
                    fill: true,
                    tension: 0.4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                    y: { beginAtZero: true, grid: { borderDash: [5, 5], color: '#e2e8f0' } },
                    x: { grid: { display: false } }
                }
            }
        });
    } catch (error) {
        console.error('Error loading chart data:', error);
    }
}

async function loadMeter() {
    const container = document.getElementById('meter-info');
    try {
        const response = await fetch(`${API_BASE}/user/meter`, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });
        const meter = await response.json();

        container.innerHTML = `
            <div class="form-grid">
                <div class="input-group">
                    <label class="input-label">Meter ID</label>
                    <div class="input-field" style="background:#f8fafc;">${meter.id}</div>
                </div>
                <div class="input-group">
                    <label class="input-label">Type</label>
                    <div class="input-field" style="background:#f8fafc; text-transform:capitalize;">${meter.type}</div>
                </div>
                <div class="input-group">
                    <label class="input-label">Location</label>
                    <div class="input-field" style="background:#f8fafc;">${meter.location}</div>
                </div>
                <div class="input-group">
                    <label class="input-label">Installed Date</label>
                    <div class="input-field" style="background:#f8fafc;">${meter.installed_date}</div>
                </div>
                <div class="input-group">
                    <label class="input-label">Status</label>
                    <div style="margin-top:10px;">
                        <span class="badge ${meter.status === 'active' ? 'badge-success' : 'badge-danger'}">
                            ${meter.status.toUpperCase()}
                        </span>
                    </div>
                </div>
            </div>
        `;
    } catch (error) {
        container.innerHTML = `
            <div class="no-data">
                <i class="fas fa-exclamation-triangle fa-3x" style="color:#ef4444; margin-bottom:15px;"></i>
                <p>Failed to load meter details.</p>
            </div>
        `;
    }
}

async function loadReadings() {
    const tbody = document.getElementById('readings-tbody');
    try {
        const response = await fetch(`${API_BASE}/user/readings`, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });
        const readings = await response.json();

        tbody.innerHTML = '';

        if (readings.length === 0) {
            tbody.innerHTML = '<tr><td colspan="3"><div class="no-data">No readings found</div></td></tr>';
            return;
        }

        readings.slice(0, 50).forEach(reading => {
            const row = tbody.insertRow();
            row.innerHTML = `
                <td>
                    <div style="font-weight:500;">${new Date(reading.timestamp).toLocaleDateString()}</div>
                    <div style="font-size:12px; color:#64748b;">${new Date(reading.timestamp).toLocaleTimeString()}</div>
                </td>
                <td style="font-weight:600; color:#0f172a;">${reading.value.toFixed(2)}</td>
                <td><span class="badge badge-secondary">${reading.unit}</span></td>
            `;
        });
    } catch (error) {
        tbody.innerHTML = '<tr><td colspan="3" style="text-align:center; color:red;">Failed to load usage history</td></tr>';
    }
}

async function loadAlerts() {
    const container = document.getElementById('alerts-list');
    try {
        const response = await fetch(`${API_BASE}/user/alerts`, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });
        const alerts = await response.json();

        container.innerHTML = '';

        if (alerts.length === 0) {
            document.getElementById('unread-alerts-dot').style.display = 'none';
            container.innerHTML = `
                <div class="no-data">
                    <i class="fas fa-bell-slash fa-3x" style="color:#cbd5e1; margin-bottom:15px;"></i>
                    <p>No new alerts</p>
                </div>`;
            return;
        }

        let hasUnread = false;

        alerts.forEach(alert => {
            if (!alert.read) hasUnread = true;

            let icon = 'fa-info-circle';
            let colorClass = 'primary';

            if (alert.type.includes('exceeded')) { icon = 'fa-exclamation-triangle'; colorClass = 'danger'; }
            if (alert.type.includes('maintenance')) { icon = 'fa-tools'; colorClass = 'warning'; }

            const alertHTML = `
                <div class="list-item ${alert.read ? '' : colorClass}">
                    <div class="item-icon">
                        <i class="fas ${icon} fa-lg text-${colorClass}"></i>
                    </div>
                    <div class="item-content">
                        <div class="item-header">
                            <span class="item-title">${alert.type.replace('_', ' ').toUpperCase()}</span>
                            <span class="item-time">${new Date(alert.timestamp).toLocaleDateString()}</span>
                        </div>
                        <div class="item-desc">${alert.message}</div>
                        ${!alert.read ? `<div style="margin-top:8px;"><span class="badge badge-primary">New</span></div>` : ''}
                    </div>
                </div>
            `;
            container.insertAdjacentHTML('beforeend', alertHTML);
        });

        document.getElementById('unread-alerts-dot').style.display = hasUnread ? 'block' : 'none';

    } catch (error) {
        container.innerHTML = '<div style="color:red; padding:20px;">Failed to load alerts</div>';
    }
}

async function loadAnalytics() {
    // Generate some dummy analytics data for the new charts
    // In a real app, this would come from a specific backend endpoint

    // Pie Chart
    const pieCtx = document.getElementById('analytics-pie-chart');
    if (pieChart) pieChart.destroy();
    pieChart = new Chart(pieCtx, {
        type: 'doughnut',
        data: {
            labels: ['Morning (6AM-12PM)', 'Afternoon (12PM-6PM)', 'Evening (6PM-12AM)', 'Night (12AM-6AM)'],
            datasets: [{
                data: [30, 25, 35, 10],
                backgroundColor: ['#fcd34d', '#fb923c', '#8b5cf6', '#1e293b'],
                borderWidth: 0
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '70%',
            plugins: {
                legend: { position: 'right' }
            }
        }
    });

    // Bar Chart (Monthly Comparison)
    const barCtx = document.getElementById('analytics-bar-chart');
    if (barChart) barChart.destroy();
    barChart = new Chart(barCtx, {
        type: 'bar',
        data: {
            labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
            datasets: [
                {
                    label: '2023',
                    data: [150, 140, 160, 155, 170, 180],
                    backgroundColor: '#cbd5e1',
                    borderRadius: 4
                },
                {
                    label: '2024',
                    data: [145, 135, 150, 160, 165, 175],
                    backgroundColor: '#3b82f6',
                    borderRadius: 4
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: { beginAtZero: true, grid: { borderDash: [5, 5], color: '#e2e8f0' } },
                x: { grid: { display: false } }
            }
        }
    });
}

async function updateProfile() {
    const btn = document.getElementById('save-profile-btn');
    const newName = document.getElementById('profile-name').value;

    if (!newName.trim()) {
        alert("Name cannot be empty");
        return;
    }

    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving...';

    try {
        const response = await fetch(`${API_BASE}/user/profile`, {
            method: 'PUT',
            headers: {
                'Authorization': `Bearer ${authToken}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ name: newName })
        });

        if (response.ok) {
            const updatedUser = await response.json();
            user.name = updatedUser.name;
            localStorage.setItem('user', JSON.stringify(user));
            document.getElementById('sidebar-name').textContent = user.name;
            document.getElementById('sidebar-avatar').textContent = user.name.charAt(0).toUpperCase();
            alert('Profile updated successfully!');
        } else {
            const data = await response.json();
            alert(data.error || 'Failed to update profile');
        }
    } catch (err) {
        console.error(err);
        alert('Error updating profile');
    } finally {
        btn.disabled = false;
        btn.innerHTML = 'Save Changes';
    }
}

function logout() {
    localStorage.removeItem('authToken');
    localStorage.removeItem('user');
    window.location.href = 'login.html';
}

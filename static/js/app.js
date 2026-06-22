// --- GLOBAL APPLICATION STATE ---
const STATE = {
    expenses: [],
    summary: { total: 0.0, summary: [] },
    budget: parseFloat(localStorage.getItem('expensegpt_budget') || localStorage.getItem('savora_budget')) || 1000.00,
    filters: {
        search: '',
        category: 'all'
    },
    sorting: {
        column: 'date', // default sort by date
        direction: 'desc' // default desc (newest first)
    },
    categories: [
        "Housing & Utilities",
        "Groceries & Household",
        "Transportation",
        "Health & Medical",
        "Entertainment & Leisure",
        "Shopping & Personal",
        "Dining Out & Restaurants",
        "Education & Learning",
        "Investments & Savings",
        "Insurance",
        "Travel & Vacation",
        "Bills & Subscriptions",
        "Family & Children",
        "Gifts & Donations",
        "Business Expenses",
        "Others"
    ],
    charts: {
        pie: null,
        bar: null
    }
};

const CATEGORY_ICONS = {
    "Housing & Utilities": "ph-house-line",
    "Groceries & Household": "ph-shopping-cart",
    "Transportation": "ph-car",
    "Health & Medical": "ph-first-aid",
    "Entertainment & Leisure": "ph-game-controller",
    "Shopping & Personal": "ph-shopping-bag",
    "Dining Out & Restaurants": "ph-fork-knife",
    "Education & Learning": "ph-student",
    "Investments & Savings": "ph-chart-line-up",
    "Insurance": "ph-shield-check",
    "Travel & Vacation": "ph-airplane",
    "Bills & Subscriptions": "ph-credit-card",
    "Family & Children": "ph-baby",
    "Gifts & Donations": "ph-gift",
    "Business Expenses": "ph-briefcase",
    "Others": "ph-dots-three-circle"
};

// Midnight Crimson palette: crimson reds → salmon → rose spectrum
const CATEGORY_COLORS = [
    '#ff5540',   // Crimson Red (primary)
    '#ffb4a8',   // Soft Salmon (primary-dim)
    '#feb2c0',   // Rose (tertiary)
    '#ff7a6a',   // Coral
    '#e7006e',   // Deep Rose (danger)
    '#ff9080',   // Pale Crimson
    '#ff3d2b',   // Vivid Red
    '#ffcbc3',   // Blush
    '#d43a2a',   // Dark Crimson
    '#ff8fa3',   // Soft Rose
    '#c00100',   // Deep Red
    '#ffb3af',   // Pink Salmon
    '#ff6b5e',   // Warm Coral
    '#ffa099',   // Light Coral
    '#ff4d6d',   // Rose Red
    '#b08080'    // Muted Warm Grey
];

// --- TOAST NOTIFICATIONS ---
function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    const icon = type === 'success' ? 'ph-check-circle-fill' : 'ph-warning-octagon-fill';
    
    toast.innerHTML = `
        <i class="ph-fill ${icon}"></i>
        <div class="toast-message">${message}</div>
    `;
    
    container.appendChild(toast);
    
    // Auto remove after 3.5 seconds
    setTimeout(() => {
        toast.classList.add('fadeOut');
        toast.addEventListener('animationend', () => {
            toast.remove();
        });
    }, 3500);
}

// --- API COMMUNICATIONS ---
async function apiFetch(endpoint, options = {}) {
    try {
        const response = await fetch(endpoint, options);
        if (!response.ok) {
            const errBody = await response.json().catch(() => ({}));
            throw new Error(errBody.error || `HTTP error! status: ${response.status}`);
        }
        return await response.json();
    } catch (error) {
        showToast(error.message || 'API connection failed', 'error');
        console.error('API Error:', error);
        return null;
    }
}

// Fetch all expenses and reload the UI state
async function loadExpensesData() {
    const expenses = await apiFetch('/api/expenses');
    if (expenses) {
        STATE.expenses = expenses;
    }
}

// Fetch spending summaries and reload the UI state
async function loadSummaryData() {
    const summary = await apiFetch('/api/summary');
    if (summary) {
        STATE.summary = summary;
    }
}

// --- DOM POPULATION AND RENDERERS ---
function initDropdowns() {
    const categorySelect = document.getElementById('category-select');
    const filterCategory = document.getElementById('filter-category');
    
    // Add categories to Add Form dropdown
    STATE.categories.forEach(cat => {
        const opt1 = document.createElement('option');
        opt1.value = cat;
        opt1.textContent = cat;
        categorySelect.appendChild(opt1);
        
        const opt2 = document.createElement('option');
        opt2.value = cat;
        opt2.textContent = cat;
        filterCategory.appendChild(opt2);
    });
}

function updateKPIs() {
    // Total spent
    const totalSpent = STATE.summary.total;
    document.getElementById('kpi-total-spent').textContent = `$${totalSpent.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    
    // Transaction count
    document.getElementById('kpi-count').textContent = STATE.expenses.length;
    
    // Top Category
    let topCat = 'None';
    let topAmt = 0;
    STATE.summary.summary.forEach(item => {
        if (item.amount > topAmt) {
            topAmt = item.amount;
            topCat = item.category;
        }
    });
    
    const topCatElement = document.getElementById('kpi-top-category');
    if (topCat !== 'None') {
        topCatElement.textContent = `${topCat} ($${topAmt.toLocaleString('en-US', { maximumFractionDigits: 0 })})`;
    } else {
        topCatElement.textContent = 'None';
    }
    
    // Update Budget card and progress bar
    const budget = STATE.budget;
    document.getElementById('kpi-budget').textContent = `$${budget.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    
    const percentage = Math.min((totalSpent / budget) * 100, 100);
    const progressBar = document.getElementById('budget-progress-bar');
    if (progressBar) {
        progressBar.style.width = `${percentage}%`;
        
        // Dynamic colors based on budget usage
        if (percentage >= 90) {
            progressBar.style.backgroundColor = 'var(--color-danger)';
        } else if (percentage >= 75) {
            progressBar.style.backgroundColor = 'var(--color-secondary)';
        } else {
            progressBar.style.backgroundColor = 'var(--color-primary)';
        }
    }
}

function renderCharts() {
    const summaryData = STATE.summary.summary;
    const labels = summaryData.map(d => d.category);
    const data = summaryData.map(d => d.amount);
    
    // Generate HSL values mapping to index of categories
    const colors = labels.map(label => {
        const catIdx = STATE.categories.indexOf(label);
        return CATEGORY_COLORS[catIdx >= 0 ? catIdx : 15];
    });

    // 1. Doughnut/Pie Chart
    const pieCtx = document.getElementById('pieChart').getContext('2d');
    if (STATE.charts.pie) {
        STATE.charts.pie.destroy();
    }
    
    if (labels.length === 0) {
        // Draw standard empty placeholder
        STATE.charts.pie = new Chart(pieCtx, {
            type: 'doughnut',
            data: {
                labels: ['No Data'],
                datasets: [{
                    data: [1],
                    backgroundColor: ['rgba(255,255,255,0.05)'],
                    borderWidth: 1,
                    borderColor: 'rgba(255,255,255,0.1)'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false }
                }
            }
        });
    } else {
        STATE.charts.pie = new Chart(pieCtx, {
            type: 'doughnut',
            data: {
                labels: labels,
                datasets: [{
                    data: data,
                    backgroundColor: colors,
                    borderWidth: 0,
                    hoverOffset: 12
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'right',
                        labels: {
                            color: '#ebbbb4',
                            font: { family: 'Hanken Grotesk', size: 12 }
                        }
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                return ` ${context.label}: $${context.raw.toFixed(2)}`;
                            }
                        }
                    }
                },
                cutout: '70%'
            }
        });
    }

    // 2. Bar Chart
    const barCtx = document.getElementById('barChart').getContext('2d');
    if (STATE.charts.bar) {
        STATE.charts.bar.destroy();
    }
    
    // Helper: Convert a hex color to rgba with an alpha
    function hexToRgba(hex, alpha) {
        const r = parseInt(hex.slice(1, 3), 16);
        const g = parseInt(hex.slice(3, 5), 16);
        const b = parseInt(hex.slice(5, 7), 16);
        return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }

    STATE.charts.bar = new Chart(barCtx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                label: 'Expenses',
                data: data,
                backgroundColor: colors.map(c => hexToRgba(c, 0.8)),
                borderRadius: 8,
                borderWidth: 0
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return ` Total: $${context.raw.toFixed(2)}`;
                        }
                    }
                }
            },
            scales: {
                x: {
                    grid: { display: false },
                    ticks: { color: '#b18780', font: { family: 'JetBrains Mono', size: 11 } }
                },
                y: {
                    grid: { color: 'rgba(255,255,255,0.04)' },
                    ticks: { color: '#b18780', font: { family: 'JetBrains Mono', size: 11 }, callback: (v) => `$${v}` }
                }
            }
        }
    });
}

// Render history table with current filters and sorting applied
function renderExpensesTable() {
    const tableBody = document.getElementById('expense-table-body');
    tableBody.innerHTML = '';
    
    // 1. Filter data
    let filtered = STATE.expenses.filter(exp => {
        const matchesSearch = exp.description.toLowerCase().includes(STATE.filters.search.toLowerCase()) ||
                              exp.category.toLowerCase().includes(STATE.filters.search.toLowerCase());
        const matchesCategory = STATE.filters.category === 'all' || exp.category === STATE.filters.category;
        return matchesSearch && matchesCategory;
    });
    
    // 2. Sort data
    filtered.sort((a, b) => {
        let valA = a[STATE.sorting.column];
        let valB = b[STATE.sorting.column];
        
        // Handle numeric conversion for amounts and IDs
        if (STATE.sorting.column === 'amount' || STATE.sorting.column === 'id') {
            valA = Number(valA);
            valB = Number(valB);
        } else if (STATE.sorting.column === 'date') {
            valA = new Date(valA);
            valB = new Date(valB);
        } else {
            valA = String(valA).toLowerCase();
            valB = String(valB).toLowerCase();
        }
        
        if (valA < valB) return STATE.sorting.direction === 'asc' ? -1 : 1;
        if (valA > valB) return STATE.sorting.direction === 'asc' ? 1 : -1;
        return 0;
    });
    
    // 3. Render rows
    if (filtered.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="6" style="text-align: center; color: var(--text-muted); padding: 40px 0;">
                    No recorded expenses found matching your criteria.
                </td>
            </tr>
        `;
        return;
    }
    
    filtered.forEach(exp => {
        const tr = document.createElement('tr');
        
        // Pretty Category Badge Color Mapping
        const catIdx = STATE.categories.indexOf(exp.category);
        const col = CATEGORY_COLORS[catIdx >= 0 ? catIdx : 15];
        const iconClass = CATEGORY_ICONS[exp.category] || "ph-tag";
        
        tr.innerHTML = `
            <td>#${exp.id}</td>
            <td><span class="cat-badge" style="border-color: ${col}; color: ${col}; background: ${col.replace(')', ', 0.05)')}"><i class="ph ${iconClass}" style="margin-right: 4px; vertical-align: middle;"></i>${exp.category}</span></td>
            <td class="td-amount">$${exp.amount.toFixed(2)}</td>
            <td>${exp.description || '<span style="color: var(--text-muted); font-style: italic;">No description</span>'}</td>
            <td class="td-date">${exp.date}</td>
            <td>
                <button class="btn-delete" data-id="${exp.id}" title="Delete Expense">
                    <i class="ph ph-trash"></i>
                </button>
            </td>
        `;
        
        tableBody.appendChild(tr);
    });
}

// Trigger full app reload from data models
async function refreshAllData() {
    await loadExpensesData();
    await loadSummaryData();
    updateKPIs();
    renderCharts();
    renderExpensesTable();
    updateCategoryBreakdown();
}

// --- EVENT HANDLERS ---
function setupTabNavigation() {
    const navItems = document.querySelectorAll('.nav-item');
    const tabContents = document.querySelectorAll('.tab-content');
    const pageTitle = document.getElementById('page-title');
    
    navItems.forEach(item => {
        item.addEventListener('click', () => {
            // Remove active status
            navItems.forEach(n => n.classList.remove('active'));
            tabContents.forEach(tc => tc.classList.remove('active'));
            
            // Add active status to current item
            item.classList.add('active');
            const tabId = item.getAttribute('data-tab');
            document.getElementById(tabId).classList.add('active');
            
            // Update Page Title
            if (tabId === 'dashboard') pageTitle.textContent = 'Dashboard Overview';
            else if (tabId === 'add-expense-tab') pageTitle.textContent = 'Record Expense';
            else if (tabId === 'history-tab') pageTitle.textContent = 'Expense Log';
        });
    });
}

function setupFormSubmit() {
    const form = document.getElementById('add-expense-form');
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const category = document.getElementById('category-select').value;
        const amount = document.getElementById('amount-input').value;
        const description = document.getElementById('description-input').value;
        
        if (!category) {
            showToast('Please select a valid expense category', 'error');
            return;
        }
        
        const response = await apiFetch('/api/expenses', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ category, amount, description })
        });
        
        if (response) {
            showToast('Expense successfully added');
            form.reset();
            
            // Auto reload state and charts
            await refreshAllData();
            
            // Redirect to dashboard tab
            document.querySelector('.nav-item[data-tab="dashboard"]').click();
        }
    });
}

function setupTableActions() {
    // Delete action
    const tableBody = document.getElementById('expense-table-body');
    tableBody.addEventListener('click', async (e) => {
        const btn = e.target.closest('.btn-delete');
        if (btn) {
            const expenseId = btn.getAttribute('data-id');
            if (confirm(`Are you sure you want to permanently delete transaction #${expenseId}?`)) {
                const response = await apiFetch(`/api/expenses/${expenseId}`, {
                    method: 'DELETE'
                });
                
                if (response) {
                    showToast('Expense deleted successfully');
                    await refreshAllData();
                }
            }
        }
    });
    
    // Filters and Search
    const searchInput = document.getElementById('table-search');
    searchInput.addEventListener('input', (e) => {
        STATE.filters.search = e.target.value;
        renderExpensesTable();
    });
    
    const filterSelect = document.getElementById('filter-category');
    filterSelect.addEventListener('change', (e) => {
        STATE.filters.category = e.target.value;
        renderExpensesTable();
    });
}

function setupTableSorting() {
    const headers = document.querySelectorAll('.expense-table th[data-sort]');
    headers.forEach(th => {
        th.addEventListener('click', () => {
            const column = th.getAttribute('data-sort');
            
            // Toggle directions if clicking same column
            if (STATE.sorting.column === column) {
                STATE.sorting.direction = STATE.sorting.direction === 'asc' ? 'desc' : 'asc';
            } else {
                STATE.sorting.column = column;
                STATE.sorting.direction = 'asc'; // reset to ascending by default
            }
            
            // Update caret icons
            headers.forEach(h => {
                const icon = h.querySelector('i');
                icon.className = 'ph ph-caret-up-down';
            });
            
            const currentIcon = th.querySelector('i');
            currentIcon.className = STATE.sorting.direction === 'asc' ? 'ph ph-caret-up' : 'ph ph-caret-down';
            
            renderExpensesTable();
        });
    });
}

function initDateBadge() {
    const today = new Date();
    document.getElementById('current-date').textContent = today.toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric'
    });
}

function setupBudgetControl() {
    const editBtn = document.getElementById('btn-edit-budget');
    const modal = document.getElementById('budget-modal');
    const closeBtn = document.getElementById('btn-close-modal');
    const saveBtn = document.getElementById('btn-save-budget');
    const input = document.getElementById('budget-input');
    
    if (editBtn && modal && closeBtn && saveBtn && input) {
        // Open modal
        editBtn.addEventListener('click', () => {
            input.value = STATE.budget.toFixed(2);
            modal.classList.add('active');
            input.focus();
        });
        
        // Close modal
        const closeModal = () => modal.classList.remove('active');
        closeBtn.addEventListener('click', closeModal);
        
        modal.addEventListener('click', (e) => {
            if (e.target === modal) closeModal();
        });
        
        // Save budget
        saveBtn.addEventListener('click', () => {
            const val = parseFloat(input.value);
            if (!isNaN(val) && val > 0) {
                STATE.budget = val;
                localStorage.setItem('expensegpt_budget', val);
                updateKPIs();
                closeModal();
                showToast(`Monthly budget updated to $${val.toFixed(2)}`);
            } else {
                showToast('Please enter a valid positive number', 'error');
            }
        });
        
        // Handle Enter key inside input
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                saveBtn.click();
            }
        });
    }
}

function setupCSVExport() {
    const exportBtn = document.getElementById('btn-export-csv');
    if (exportBtn) {
        exportBtn.addEventListener('click', () => {
            if (STATE.expenses.length === 0) {
                showToast('No expenses to export', 'error');
                return;
            }
            
            let csv = 'ID,Category,Amount,Description,Date\n';
            STATE.expenses.forEach(exp => {
                const desc = (exp.description || '').replace(/"/g, '""');
                csv += `${exp.id},"${exp.category}",${exp.amount},"${desc}","${exp.date}"\n`;
            });
            
            const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.setAttribute('href', url);
            link.setAttribute('download', `expensegpt_expenses_${new Date().toISOString().slice(0,10)}.csv`);
            link.style.visibility = 'hidden';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            showToast('Expenses exported successfully');
        });
    }
}

function setupResetAllControl() {
    const resetBtn = document.getElementById('btn-reset-all');
    const modal = document.getElementById('reset-modal');
    const closeBtn = document.getElementById('btn-close-reset-modal');
    const cancelBtn = document.getElementById('btn-cancel-reset');
    const confirmBtn = document.getElementById('btn-confirm-reset');
    
    if (resetBtn && modal && closeBtn && cancelBtn && confirmBtn) {
        // Open reset modal
        resetBtn.addEventListener('click', () => {
            modal.classList.add('active');
        });
        
        // Close modal handlers
        const closeModal = () => modal.classList.remove('active');
        closeBtn.addEventListener('click', closeModal);
        cancelBtn.addEventListener('click', closeModal);
        modal.addEventListener('click', (e) => {
            if (e.target === modal) closeModal();
        });
        
        // Confirm reset database and budget
        confirmBtn.addEventListener('click', async () => {
            const response = await apiFetch('/api/reset', {
                method: 'POST'
            });
            
            if (response) {
                // Clear localStorage budget
                localStorage.removeItem('expensegpt_budget');
                localStorage.removeItem('savora_budget');
                STATE.budget = 1000.00; // reset state budget
                
                showToast('All transaction records have been reset');
                closeModal();
                
                // Refresh all UI elements
                await refreshAllData();
                
                // Redirect to dashboard
                document.querySelector('.nav-item[data-tab="dashboard"]').click();
            }
        });
    }
}

function updateCategoryBreakdown() {
    const listContainer = document.getElementById('category-breakdown-list');
    if (!listContainer) return;
    listContainer.innerHTML = '';
    
    const totalSpent = STATE.summary.total;
    if (totalSpent === 0) {
        listContainer.innerHTML = '<div style="color: var(--text-muted); grid-column: 1/-1; text-align: center; padding: 20px 0; font-family: var(--font-mono); font-size: 13px;">No spending category data available</div>';
        return;
    }
    
    // Sort categories by spending amount descending
    const sorted = [...STATE.summary.summary].sort((a, b) => b.amount - a.amount);
    
    sorted.forEach(item => {
        const percentage = ((item.amount / totalSpent) * 100).toFixed(1);
        const catIdx = STATE.categories.indexOf(item.category);
        const col = CATEGORY_COLORS[catIdx >= 0 ? catIdx : 15];
        const iconClass = CATEGORY_ICONS[item.category] || "ph-tag";
        
        const div = document.createElement('div');
        div.className = 'breakdown-item';
        div.style = `background: rgba(32, 31, 31, 0.4); border: 1px solid rgba(255,255,255,0.05); border-radius: 16px; padding: 16px; display: flex; flex-direction: column; gap: 10px; transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);`;
        
        // Parse hex color for glow effects
        function parseHex(hex) {
            const r = parseInt(hex.slice(1,3), 16);
            const g = parseInt(hex.slice(3,5), 16);
            const b = parseInt(hex.slice(5,7), 16);
            return `${r},${g},${b}`;
        }
        const rgb = parseHex(col);
        
        // Add dynamic mouseover events for glow effects
        div.addEventListener('mouseenter', () => {
            div.style.borderColor = col;
            div.style.boxShadow = `0 0 16px rgba(${rgb}, 0.25)`;
            div.style.transform = 'translateY(-2px)';
            div.style.background = `rgba(${rgb}, 0.08)`;
        });
        div.addEventListener('mouseleave', () => {
            div.style.borderColor = 'rgba(255,255,255,0.05)';
            div.style.boxShadow = 'none';
            div.style.transform = 'translateY(0)';
            div.style.background = 'rgba(32, 31, 31, 0.4)';
        });
        
        div.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: center;">
                <span style="display: flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 600; color: var(--text-primary); font-family: var(--font-heading);">
                    <i class="ph ${iconClass}" style="color: ${col}; font-size: 16px;"></i>
                    ${item.category}
                </span>
                <span style="font-family: var(--font-mono); font-size: 12px; font-weight: 700; color: ${col};">
                    ${percentage}%
                </span>
            </div>
            <div style="display: flex; justify-content: space-between; align-items: baseline; font-size: 12px; font-family: var(--font-mono);">
                <span style="color: var(--text-secondary); font-size: 11px;">$${item.amount.toFixed(2)} spent</span>
            </div>
            <div style="background: rgba(255, 255, 255, 0.04); border-radius: 4px; height: 4px; overflow: hidden; width: 100%; margin-top: 2px;">
                <div style="background: linear-gradient(90deg, ${col}, rgba(${rgb}, 0.5)); height: 100%; width: ${percentage}%; transition: width 0.5s ease; border-radius: 4px;"></div>
            </div>
        `;
        listContainer.appendChild(div);
    });
}

// --- INITIALIZATION ---
document.addEventListener('DOMContentLoaded', () => {
    initDateBadge();
    initDropdowns();
    setupTabNavigation();
    setupFormSubmit();
    setupTableActions();
    setupTableSorting();
    setupBudgetControl();
    setupCSVExport();
    setupResetAllControl();
    
    // Initial fetch
    refreshAllData();
});

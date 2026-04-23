const API_BASE = '';

const statusMap = {
    'pending': '待处理',
    'processing': '处理中',
    'resolved': '已解决',
    'closed': '已关闭'
};

const priorityMap = {
    'high': '高',
    'medium': '中',
    'low': '低'
};

function showToast(message, type = 'info') {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = `toast ${type} show`;
    
    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

async function apiCall(url, options = {}) {
    try {
        const response = await fetch(API_BASE + url, {
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            },
            ...options,
            body: options.body ? JSON.stringify(options.body) : undefined
        });
        
        const data = await response.json();
        
        if (!response.ok) {
            throw new Error(data.message || '请求失败');
        }
        
        return data;
    } catch (error) {
        showToast(error.message, 'error');
        throw error;
    }
}

function initTabs() {
    const navBtns = document.querySelectorAll('.nav-btn');
    const tabContents = document.querySelectorAll('.tab-content');

    navBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const tab = btn.dataset.tab;
            
            navBtns.forEach(b => b.classList.remove('active'));
            tabContents.forEach(t => t.classList.remove('active'));
            
            btn.classList.add('active');
            document.getElementById(`${tab}-tab`).classList.add('active');
            
            if (tab === 'tickets') {
                refreshTickets();
            } else if (tab === 'statistics') {
                loadStatistics();
            } else if (tab === 'knowledge') {
                refreshKnowledge();
            }
        });
    });
}

async function loadCategories() {
    try {
        const data = await apiCall('/api/categories');
        const categories = data.data || [];
        
        const categorySelects = [
            document.getElementById('ticket-category'),
            document.getElementById('knowledge-category'),
            document.getElementById('knowledge-add-category')
        ];
        
        categorySelects.forEach(select => {
            if (select) {
                const currentValue = select.value;
                select.innerHTML = '<option value="">请选择类别</option>';
                categories.forEach(cat => {
                    const option = document.createElement('option');
                    option.value = cat;
                    option.textContent = cat;
                    if (cat === currentValue) option.selected = true;
                    select.appendChild(option);
                });
            }
        });
    } catch (error) {
        console.error('加载类别失败:', error);
    }
}

async function refreshTickets() {
    const ticketList = document.getElementById('ticket-list');
    ticketList.innerHTML = '<div class="loading">加载中...</div>';

    try {
        const status = document.getElementById('filter-status').value;
        const priority = document.getElementById('filter-priority').value;
        const search = document.getElementById('search-tickets').value;

        let url = '/api/tickets?';
        if (status) url += `status=${encodeURIComponent(status)}&`;
        if (priority) url += `priority=${encodeURIComponent(priority)}&`;
        if (search) url += `search=${encodeURIComponent(search)}&`;

        const data = await apiCall(url);
        const tickets = data.data || [];

        if (tickets.length === 0) {
            ticketList.innerHTML = `
                <div class="empty-state">
                    <h3>暂无数据</h3>
                    <p>没有找到符合条件的工单</p>
                </div>
            `;
            return;
        }

        ticketList.innerHTML = tickets.map(ticket => `
            <div class="ticket-card" onclick="viewTicketDetail(${ticket.id})">
                <div class="ticket-header">
                    <div class="ticket-title">${escapeHtml(ticket.title)}</div>
                    <span class="ticket-id">#${ticket.id}</span>
                </div>
                <div class="ticket-meta">
                    <span class="badge badge-${ticket.status}">${statusMap[ticket.status]}</span>
                    <span class="badge badge-${ticket.priority}">优先级: ${priorityMap[ticket.priority]}</span>
                    <span class="badge badge-category">${escapeHtml(ticket.category || '未分类')}</span>
                </div>
                <div class="ticket-footer">
                    <div>
                        <span>提交人: ${escapeHtml(ticket.submitter)}</span>
                        <span style="margin-left: 1rem;">创建时间: ${formatDate(ticket.created_at)}</span>
                    </div>
                    <div class="ticket-actions" onclick="event.stopPropagation()">
                        <button class="btn btn-primary btn-small" onclick="viewTicketDetail(${ticket.id})">查看</button>
                        <button class="btn btn-success btn-small" onclick="processTicket(${ticket.id})">处理</button>
                    </div>
                </div>
            </div>
        `).join('');
    } catch (error) {
        ticketList.innerHTML = `
            <div class="empty-state">
                <h3>加载失败</h3>
                <p>${error.message}</p>
            </div>
        `;
    }
}

function resetFilters() {
    document.getElementById('filter-status').value = '';
    document.getElementById('filter-priority').value = '';
    document.getElementById('search-tickets').value = '';
    refreshTickets();
}

async function viewTicketDetail(id) {
    const modal = document.getElementById('ticket-detail-modal');
    const content = document.getElementById('ticket-detail-content');
    const title = document.getElementById('modal-ticket-title');

    modal.classList.add('active');
    content.innerHTML = '<div class="loading">加载中...</div>';

    try {
        const data = await apiCall(`/api/tickets/${id}`);
        const { ticket, processingRecords } = data.data;

        title.textContent = `工单详情 #${ticket.id}`;

        content.innerHTML = `
            <div class="ticket-detail">
                <div class="ticket-detail-section">
                    <h4>基本信息</h4>
                    <div class="ticket-detail-row">
                        <span class="ticket-detail-label">工单标题:</span>
                        <span class="ticket-detail-value">${escapeHtml(ticket.title)}</span>
                    </div>
                    <div class="ticket-detail-row">
                        <span class="ticket-detail-label">状态:</span>
                        <span class="ticket-detail-value"><span class="badge badge-${ticket.status}">${statusMap[ticket.status]}</span></span>
                    </div>
                    <div class="ticket-detail-row">
                        <span class="ticket-detail-label">优先级:</span>
                        <span class="ticket-detail-value"><span class="badge badge-${ticket.priority}">${priorityMap[ticket.priority]}</span></span>
                    </div>
                    <div class="ticket-detail-row">
                        <span class="ticket-detail-label">类别:</span>
                        <span class="ticket-detail-value">${escapeHtml(ticket.category || '未分类')}</span>
                    </div>
                    <div class="ticket-detail-row">
                        <span class="ticket-detail-label">提交人:</span>
                        <span class="ticket-detail-value">${escapeHtml(ticket.submitter)}</span>
                    </div>
                    <div class="ticket-detail-row">
                        <span class="ticket-detail-label">创建时间:</span>
                        <span class="ticket-detail-value">${formatDate(ticket.created_at)}</span>
                    </div>
                    <div class="ticket-detail-row">
                        <span class="ticket-detail-label">更新时间:</span>
                        <span class="ticket-detail-value">${formatDate(ticket.updated_at)}</span>
                    </div>
                </div>
                
                <div class="ticket-detail-section">
                    <h4>问题描述</h4>
                    <p style="white-space: pre-wrap;">${escapeHtml(ticket.description || '无')}</p>
                </div>

                <div class="ticket-detail-section">
                    <h4>处理记录</h4>
                    ${processingRecords.length === 0 ? 
                        '<p style="color: var(--text-muted);">暂无处理记录</p>' :
                        processingRecords.map(record => `
                            <div class="processing-record">
                                <div class="processing-header">
                                    <span class="processing-handler">${escapeHtml(record.handler)}</span>
                                    <span class="processing-time">${formatDate(record.created_at)}</span>
                                </div>
                                ${record.process_content ? `<div class="processing-content">${escapeHtml(record.process_content)}</div>` : ''}
                                ${record.cause_analysis ? `<div class="processing-solution"><strong>原因分析:</strong> ${escapeHtml(record.cause_analysis)}</div>` : ''}
                                ${record.solution ? `<div class="processing-solution"><strong>解决方案:</strong> ${escapeHtml(record.solution)}</div>` : ''}
                            </div>
                        `).join('')
                    }
                </div>

                <div style="display: flex; gap: 1rem; justify-content: flex-end;">
                    <button class="btn btn-primary" onclick="processTicket(${ticket.id}); closeModal('ticket-detail-modal');">处理工单</button>
                </div>
            </div>
        `;
    } catch (error) {
        content.innerHTML = `<p style="color: var(--danger-color);">加载失败: ${error.message}</p>`;
    }
}

function processTicket(id) {
    const modal = document.getElementById('process-modal');
    document.getElementById('process-ticket-id').value = id;
    
    document.getElementById('process-handler').value = '';
    document.getElementById('process-content').value = '';
    document.getElementById('process-cause').value = '';
    document.getElementById('process-solution').value = '';
    document.getElementById('process-status').value = 'processing';
    
    modal.classList.add('active');
}

function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.remove('active');
    }
}

function showAddKnowledgeModal() {
    const modal = document.getElementById('add-knowledge-modal');
    document.getElementById('knowledge-problem').value = '';
    document.getElementById('knowledge-cause').value = '';
    document.getElementById('knowledge-solution').value = '';
    document.getElementById('knowledge-tags').value = '';
    loadCategories();
    modal.classList.add('active');
}

async function submitTicket(e) {
    e.preventDefault();

    const title = document.getElementById('ticket-title').value.trim();
    const submitter = document.getElementById('ticket-submitter').value.trim();
    const category = document.getElementById('ticket-category').value;
    const priority = document.getElementById('ticket-priority').value;
    const description = document.getElementById('ticket-description').value.trim();

    if (!title || !submitter || !category) {
        showToast('请填写所有必填字段', 'error');
        return;
    }

    try {
        await apiCall('/api/tickets', {
            method: 'POST',
            body: { title, submitter, category, priority, description }
        });

        showToast('工单提交成功!', 'success');
        document.getElementById('submit-form').reset();
        loadCategories();
        
        document.querySelector('.nav-btn[data-tab="tickets"]').click();
    } catch (error) {
        console.error('提交工单失败:', error);
    }
}

async function submitProcessing(e) {
    e.preventDefault();

    const ticketId = document.getElementById('process-ticket-id').value;
    const handler = document.getElementById('process-handler').value.trim();
    const processContent = document.getElementById('process-content').value.trim();
    const causeAnalysis = document.getElementById('process-cause').value.trim();
    const solution = document.getElementById('process-solution').value.trim();
    const status = document.getElementById('process-status').value;

    if (!handler) {
        showToast('请填写处理人', 'error');
        return;
    }

    try {
        await apiCall(`/api/tickets/${ticketId}/process`, {
            method: 'POST',
            body: { handler, process_content: processContent, cause_analysis: causeAnalysis, solution }
        });

        await apiCall(`/api/tickets/${ticketId}/status`, {
            method: 'PUT',
            body: { status }
        });

        showToast('处理记录提交成功!', 'success');
        closeModal('process-modal');
        refreshTickets();
        loadCategories();
    } catch (error) {
        console.error('提交处理失败:', error);
    }
}

async function submitKnowledge(e) {
    e.preventDefault();

    const problem = document.getElementById('knowledge-problem').value.trim();
    const category = document.getElementById('knowledge-add-category').value;
    const causeAnalysis = document.getElementById('knowledge-cause').value.trim();
    const solution = document.getElementById('knowledge-solution').value.trim();
    const tags = document.getElementById('knowledge-tags').value.trim();

    if (!problem) {
        showToast('请填写问题描述', 'error');
        return;
    }

    try {
        await apiCall('/api/knowledge', {
            method: 'POST',
            body: { problem, category, cause_analysis: causeAnalysis, solution, tags }
        });

        showToast('知识库添加成功!', 'success');
        closeModal('add-knowledge-modal');
        refreshKnowledge();
        loadCategories();
    } catch (error) {
        console.error('添加知识库失败:', error);
    }
}

async function refreshKnowledge() {
    const knowledgeList = document.getElementById('knowledge-list');
    knowledgeList.innerHTML = '<div class="loading">加载中...</div>';

    try {
        const category = document.getElementById('knowledge-category').value;
        const search = document.getElementById('search-knowledge').value;

        let url = '/api/knowledge?';
        if (category) url += `category=${encodeURIComponent(category)}&`;
        if (search) url += `search=${encodeURIComponent(search)}&`;

        const data = await apiCall(url);
        const knowledge = data.data || [];

        if (knowledge.length === 0) {
            knowledgeList.innerHTML = `
                <div class="empty-state">
                    <h3>暂无知识库</h3>
                    <p>处理工单时填写原因分析和解决方案会自动加入知识库</p>
                </div>
            `;
            return;
        }

        knowledgeList.innerHTML = knowledge.map(item => `
            <div class="knowledge-card" onclick="viewKnowledgeDetail(${item.id})">
                <div class="knowledge-card-header">
                    <div class="knowledge-card-title">${escapeHtml(item.problem)}</div>
                    <span class="knowledge-card-usage">${item.usage_count} 次查看</span>
                </div>
                <div class="knowledge-card-preview">
                    ${item.solution ? escapeHtml(item.solution).substring(0, 150) + '...' : 
                      (item.cause_analysis ? escapeHtml(item.cause_analysis).substring(0, 150) + '...' : '点击查看详情')}
                </div>
                <div class="knowledge-card-footer">
                    <div class="knowledge-tags">
                        <span class="tag">${escapeHtml(item.category || '未分类')}</span>
                        ${(item.tags || '').split(',').filter(t => t.trim()).map(tag => 
                            `<span class="tag">${escapeHtml(tag.trim())}</span>`
                        ).join('')}
                    </div>
                    <span>${formatDate(item.created_at)}</span>
                </div>
            </div>
        `).join('');
    } catch (error) {
        knowledgeList.innerHTML = `
            <div class="empty-state">
                <h3>加载失败</h3>
                <p>${error.message}</p>
            </div>
        `;
    }
}

async function viewKnowledgeDetail(id) {
    const modal = document.getElementById('knowledge-detail-modal');
    const content = document.getElementById('knowledge-detail-content');
    const title = document.getElementById('knowledge-modal-title');

    modal.classList.add('active');
    content.innerHTML = '<div class="loading">加载中...</div>';

    try {
        const data = await apiCall(`/api/knowledge/${id}`);
        const item = data.data;

        title.textContent = item.problem;

        content.innerHTML = `
            <div class="ticket-detail">
                <div class="ticket-detail-section">
                    <h4>基本信息</h4>
                    <div class="ticket-detail-row">
                        <span class="ticket-detail-label">类别:</span>
                        <span class="ticket-detail-value">${escapeHtml(item.category || '未分类')}</span>
                    </div>
                    <div class="ticket-detail-row">
                        <span class="ticket-detail-label">查看次数:</span>
                        <span class="ticket-detail-value">${item.usage_count} 次</span>
                    </div>
                    <div class="ticket-detail-row">
                        <span class="ticket-detail-label">创建时间:</span>
                        <span class="ticket-detail-value">${formatDate(item.created_at)}</span>
                    </div>
                    <div class="ticket-detail-row">
                        <span class="ticket-detail-label">标签:</span>
                        <span class="ticket-detail-value">
                            ${(item.tags || '').split(',').filter(t => t.trim()).map(tag => 
                                `<span class="tag" style="margin-right: 0.25rem;">${escapeHtml(tag.trim())}</span>`
                            ).join('') || '无'}
                        </span>
                    </div>
                </div>
                
                ${item.cause_analysis ? `
                <div class="ticket-detail-section">
                    <h4>原因分析</h4>
                    <p style="white-space: pre-wrap;">${escapeHtml(item.cause_analysis)}</p>
                </div>
                ` : ''}

                ${item.solution ? `
                <div class="ticket-detail-section">
                    <h4>解决方案</h4>
                    <p style="white-space: pre-wrap;">${escapeHtml(item.solution)}</p>
                </div>
                ` : ''}
            </div>
        `;
    } catch (error) {
        content.innerHTML = `<p style="color: var(--danger-color);">加载失败: ${error.message}</p>`;
    }
}

async function loadStatistics() {
    const statsCards = document.getElementById('stats-cards');
    statsCards.innerHTML = '<div class="loading">加载中...</div>';

    try {
        const startDate = document.getElementById('stat-start-date').value;
        const endDate = document.getElementById('stat-end-date').value;

        let url = '/api/statistics?';
        if (startDate && endDate) {
            url += `startDate=${encodeURIComponent(startDate)}&endDate=${encodeURIComponent(endDate)}`;
        }

        const data = await apiCall(url);
        const stats = data.data;

        statsCards.innerHTML = `
            <div class="stat-card">
                <div class="stat-value">${stats.totalTickets}</div>
                <div class="stat-label">总工单数</div>
            </div>
            <div class="stat-card">
                <div class="stat-value">${stats.statusStats.pending || 0}</div>
                <div class="stat-label">待处理工单</div>
            </div>
            <div class="stat-card">
                <div class="stat-value">${stats.avgProcessingDays.toFixed(1)}</div>
                <div class="stat-label">平均处理天数</div>
            </div>
            <div class="stat-card">
                <div class="stat-value">${stats.knowledgeCount}</div>
                <div class="stat-label">知识库条目</div>
            </div>
        `;

        renderStatusChart(stats.statusStats);
        renderCategoryChart(stats.categoryStats);
        renderPriorityChart(stats.priorityStats);
        renderKnowledgeStats(stats.knowledgeCount, stats.knowledgeUsage);
        renderTrendChart(stats.dailyStats);
    } catch (error) {
        statsCards.innerHTML = `
            <div class="empty-state">
                <h3>加载失败</h3>
                <p>${error.message}</p>
            </div>
        `;
    }
}

function renderStatusChart(statusStats) {
    const container = document.getElementById('status-chart');
    const maxValue = Math.max(...Object.values(statusStats), 1);

    container.innerHTML = Object.entries(statusMap).map(([key, label]) => {
        const count = statusStats[key] || 0;
        const percentage = (count / maxValue) * 100;
        return `
            <div class="chart-bar">
                <span class="chart-bar-label">${label}</span>
                <div class="chart-bar-fill">
                    <div class="chart-bar-inner" style="width: ${percentage}%; background: ${getStatusColor(key)};"></div>
                    <span class="chart-bar-count">${count}</span>
                </div>
            </div>
        `;
    }).join('');
}

function renderCategoryChart(categoryStats) {
    const container = document.getElementById('category-chart');
    if (categoryStats.length === 0) {
        container.innerHTML = '<p style="color: var(--text-muted); text-align: center; padding: 2rem;">暂无数据</p>';
        return;
    }

    const maxValue = Math.max(...categoryStats.map(c => c.count), 1);

    container.innerHTML = categoryStats.map(cat => {
        const percentage = (cat.count / maxValue) * 100;
        return `
            <div class="chart-bar">
                <span class="chart-bar-label">${escapeHtml(cat.category || '未分类')}</span>
                <div class="chart-bar-fill">
                    <div class="chart-bar-inner" style="width: ${percentage}%;"></div>
                    <span class="chart-bar-count">${cat.count}</span>
                </div>
            </div>
        `;
    }).join('');
}

function renderPriorityChart(priorityStats) {
    const container = document.getElementById('priority-chart');
    const maxValue = Math.max(...priorityStats.map(p => p.count), 1);

    container.innerHTML = Object.entries(priorityMap).map(([key, label]) => {
        const item = priorityStats.find(p => p.priority === key);
        const count = item ? item.count : 0;
        const percentage = (count / maxValue) * 100;
        return `
            <div class="chart-bar">
                <span class="chart-bar-label">${label}</span>
                <div class="chart-bar-fill">
                    <div class="chart-bar-inner" style="width: ${percentage}%; background: ${getPriorityColor(key)};"></div>
                    <span class="chart-bar-count">${count}</span>
                </div>
            </div>
        `;
    }).join('');
}

function renderKnowledgeStats(count, usage) {
    const container = document.getElementById('knowledge-stats');
    container.innerHTML = `
        <div style="display: flex; justify-content: space-around; text-align: center; padding: 1rem;">
            <div>
                <div style="font-size: 2rem; font-weight: 700; color: var(--primary-color);">${count}</div>
                <div style="font-size: 0.85rem; color: var(--text-muted);">知识条目</div>
            </div>
            <div>
                <div style="font-size: 2rem; font-weight: 700; color: var(--success-color);">${usage || 0}</div>
                <div style="font-size: 0.85rem; color: var(--text-muted);">总查看次数</div>
            </div>
        </div>
    `;
}

function renderTrendChart(dailyStats) {
    const container = document.getElementById('trend-chart');
    
    if (dailyStats.length === 0) {
        container.innerHTML = '<p style="color: var(--text-muted); text-align: center; padding: 2rem;">暂无数据</p>';
        return;
    }

    const maxValue = Math.max(...dailyStats.map(d => d.count), 1);
    const displayStats = dailyStats.slice(0, 15);

    container.innerHTML = `
        <div class="trend-chart">
            ${displayStats.reverse().map(day => {
                const height = (day.count / maxValue) * 180 + 20;
                const date = new Date(day.date);
                const label = `${date.getMonth() + 1}/${date.getDate()}`;
                return `
                    <div class="trend-bar" title="${day.date}: ${day.count} 单">
                        <div class="trend-bar-fill" style="height: ${height}px;"></div>
                        <span class="trend-bar-label">${label}</span>
                    </div>
                `;
            }).join('')}
        </div>
    `;
}

function getStatusColor(status) {
    const colors = {
        'pending': '#ffc107',
        'processing': '#17a2b8',
        'resolved': '#28a745',
        'closed': '#6c757d'
    };
    return colors[status] || '#6c757d';
}

function getPriorityColor(priority) {
    const colors = {
        'high': '#dc3545',
        'medium': '#ffc107',
        'low': '#28a745'
    };
    return colors[priority] || '#6c757d';
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function formatDate(dateStr) {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    return date.toLocaleString('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
    });
}

document.addEventListener('DOMContentLoaded', () => {
    initTabs();
    loadCategories();
    refreshTickets();

    document.getElementById('submit-form').addEventListener('submit', submitTicket);
    document.getElementById('process-form').addEventListener('submit', submitProcessing);
    document.getElementById('add-knowledge-form').addEventListener('submit', submitKnowledge);

    document.getElementById('search-tickets').addEventListener('input', debounce(refreshTickets, 300));
    document.getElementById('filter-status').addEventListener('change', refreshTickets);
    document.getElementById('filter-priority').addEventListener('change', refreshTickets);

    document.getElementById('search-knowledge').addEventListener('input', debounce(refreshKnowledge, 300));
    document.getElementById('knowledge-category').addEventListener('change', refreshKnowledge);

    const today = new Date();
    const lastMonth = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);
    document.getElementById('stat-end-date').value = today.toISOString().split('T')[0];
    document.getElementById('stat-start-date').value = lastMonth.toISOString().split('T')[0];

    document.querySelectorAll('.modal').forEach(modal => {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.classList.remove('active');
            }
        });
    });
});

function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

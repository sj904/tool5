const fs = require('fs');
const path = require('path');

const dataPath = path.join(__dirname, 'data');
const ticketsFile = path.join(dataPath, 'tickets.json');
const processingFile = path.join(dataPath, 'processing.json');
const knowledgeFile = path.join(dataPath, 'knowledge.json');

function ensureDataDir() {
    if (!fs.existsSync(dataPath)) {
        fs.mkdirSync(dataPath, { recursive: true });
    }
}

function readJSON(filePath, defaultValue = []) {
    ensureDataDir();
    if (!fs.existsSync(filePath)) {
        writeJSON(filePath, defaultValue);
        return defaultValue;
    }
    try {
        const content = fs.readFileSync(filePath, 'utf8');
        return JSON.parse(content);
    } catch (error) {
        return defaultValue;
    }
}

function writeJSON(filePath, data) {
    ensureDataDir();
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

function getCurrentTime() {
    return new Date().toISOString();
}

function generateId(array) {
    if (array.length === 0) return 1;
    const maxId = Math.max(...array.map(item => item.id || 0));
    return maxId + 1;
}

const db = {
    getTickets: function(filters = {}) {
        let tickets = readJSON(ticketsFile, []);
        
        if (filters.status) {
            tickets = tickets.filter(t => t.status === filters.status);
        }
        if (filters.category) {
            tickets = tickets.filter(t => t.category === filters.category);
        }
        if (filters.priority) {
            tickets = tickets.filter(t => t.priority === filters.priority);
        }
        if (filters.search) {
            const searchTerm = filters.search.toLowerCase();
            tickets = tickets.filter(t => 
                (t.title && t.title.toLowerCase().includes(searchTerm)) ||
                (t.description && t.description.toLowerCase().includes(searchTerm)) ||
                (t.submitter && t.submitter.toLowerCase().includes(searchTerm))
            );
        }
        
        tickets.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
        
        return tickets;
    },

    getTicketById: function(id) {
        const tickets = readJSON(ticketsFile, []);
        return tickets.find(t => t.id === parseInt(id) || t.id === id);
    },

    createTicket: function(ticketData) {
        const tickets = readJSON(ticketsFile, []);
        const newTicket = {
            id: generateId(tickets),
            title: ticketData.title,
            description: ticketData.description || '',
            submitter: ticketData.submitter,
            category: ticketData.category || '其他',
            priority: ticketData.priority || 'medium',
            status: 'pending',
            created_at: getCurrentTime(),
            updated_at: getCurrentTime()
        };
        tickets.push(newTicket);
        writeJSON(ticketsFile, tickets);
        return newTicket;
    },

    updateTicketStatus: function(id, status) {
        const tickets = readJSON(ticketsFile, []);
        const index = tickets.findIndex(t => t.id === parseInt(id) || t.id === id);
        if (index !== -1) {
            tickets[index].status = status;
            tickets[index].updated_at = getCurrentTime();
            writeJSON(ticketsFile, tickets);
            return true;
        }
        return false;
    },

    getProcessingRecords: function(ticketId) {
        const records = readJSON(processingFile, []);
        return records
            .filter(r => r.ticket_id === parseInt(ticketId) || r.ticket_id === ticketId)
            .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
    },

    createProcessingRecord: function(recordData) {
        const records = readJSON(processingFile, []);
        const newRecord = {
            id: generateId(records),
            ticket_id: recordData.ticket_id,
            handler: recordData.handler,
            process_content: recordData.process_content || '',
            cause_analysis: recordData.cause_analysis || '',
            solution: recordData.solution || '',
            created_at: getCurrentTime()
        };
        records.push(newRecord);
        writeJSON(processingFile, records);
        return newRecord;
    },

    getKnowledge: function(filters = {}) {
        let knowledge = readJSON(knowledgeFile, []);
        
        if (filters.category) {
            knowledge = knowledge.filter(k => k.category === filters.category);
        }
        if (filters.tags) {
            const tagTerm = filters.tags.toLowerCase();
            knowledge = knowledge.filter(k => 
                k.tags && k.tags.toLowerCase().includes(tagTerm)
            );
        }
        if (filters.search) {
            const searchTerm = filters.search.toLowerCase();
            knowledge = knowledge.filter(k => 
                (k.problem && k.problem.toLowerCase().includes(searchTerm)) ||
                (k.cause_analysis && k.cause_analysis.toLowerCase().includes(searchTerm)) ||
                (k.solution && k.solution.toLowerCase().includes(searchTerm))
            );
        }
        
        knowledge.sort((a, b) => {
            if (b.usage_count !== a.usage_count) {
                return b.usage_count - a.usage_count;
            }
            return new Date(b.created_at) - new Date(a.created_at);
        });
        
        return knowledge;
    },

    getKnowledgeById: function(id) {
        const knowledge = readJSON(knowledgeFile, []);
        const item = knowledge.find(k => k.id === parseInt(id) || k.id === id);
        if (item) {
            item.usage_count = (item.usage_count || 0) + 1;
            item.updated_at = getCurrentTime();
            writeJSON(knowledgeFile, knowledge);
        }
        return item;
    },

    getKnowledgeByTicketId: function(ticketId) {
        const knowledge = readJSON(knowledgeFile, []);
        return knowledge.find(k => 
            k.ticket_id === parseInt(ticketId) || k.ticket_id === ticketId
        );
    },

    createKnowledge: function(knowledgeData) {
        const knowledge = readJSON(knowledgeFile, []);
        const newItem = {
            id: generateId(knowledge),
            ticket_id: knowledgeData.ticket_id || null,
            category: knowledgeData.category || '其他',
            problem: knowledgeData.problem,
            cause_analysis: knowledgeData.cause_analysis || '',
            solution: knowledgeData.solution || '',
            tags: knowledgeData.tags || '',
            usage_count: 0,
            created_at: getCurrentTime(),
            updated_at: getCurrentTime()
        };
        knowledge.push(newItem);
        writeJSON(knowledgeFile, knowledge);
        return newItem;
    },

    getCategories: function() {
        const tickets = readJSON(ticketsFile, []);
        const knowledge = readJSON(knowledgeFile, []);
        
        const categories = new Set();
        const defaultCategories = ['技术问题', '功能需求', 'bug修复', '咨询服务', '其他'];
        
        defaultCategories.forEach(c => categories.add(c));
        tickets.forEach(t => {
            if (t.category && t.category.trim()) {
                categories.add(t.category);
            }
        });
        knowledge.forEach(k => {
            if (k.category && k.category.trim()) {
                categories.add(k.category);
            }
        });
        
        return Array.from(categories);
    },

    getStatistics: function(startDate, endDate) {
        const tickets = readJSON(ticketsFile, []);
        const processing = readJSON(processingFile, []);
        const knowledge = readJSON(knowledgeFile, []);
        
        let filteredTickets = tickets;
        if (startDate && endDate) {
            filteredTickets = tickets.filter(t => {
                const ticketDate = new Date(t.created_at);
                return ticketDate >= new Date(startDate) && ticketDate <= new Date(endDate + 'T23:59:59');
            });
        }
        
        const statusStats = {
            pending: filteredTickets.filter(t => t.status === 'pending').length,
            processing: filteredTickets.filter(t => t.status === 'processing').length,
            resolved: filteredTickets.filter(t => t.status === 'resolved').length,
            closed: filteredTickets.filter(t => t.status === 'closed').length
        };
        
        const categoryMap = {};
        filteredTickets.forEach(t => {
            const cat = t.category || '其他';
            categoryMap[cat] = (categoryMap[cat] || 0) + 1;
        });
        const categoryStats = Object.entries(categoryMap).map(([category, count]) => ({ category, count }));
        
        const priorityMap = {};
        filteredTickets.forEach(t => {
            const p = t.priority || 'medium';
            priorityMap[p] = (priorityMap[p] || 0) + 1;
        });
        const priorityStats = Object.entries(priorityMap).map(([priority, count]) => ({ priority, count }));
        
        const dailyMap = {};
        filteredTickets.forEach(t => {
            const date = t.created_at.split('T')[0];
            dailyMap[date] = (dailyMap[date] || 0) + 1;
        });
        const dailyStats = Object.entries(dailyMap).map(([date, count]) => ({ date, count }));
        dailyStats.sort((a, b) => new Date(b.date) - new Date(a.date));
        
        const resolvedTickets = tickets.filter(t => 
            t.status === 'resolved' || t.status === 'closed'
        );
        
        let totalProcessingDays = 0;
        resolvedTickets.forEach(ticket => {
            const ticketProcessing = processing.filter(p => 
                p.ticket_id === ticket.id
            );
            if (ticketProcessing.length > 0) {
                const firstProcess = ticketProcessing[0];
                const ticketTime = new Date(ticket.created_at);
                const processTime = new Date(firstProcess.created_at);
                const diffDays = (processTime - ticketTime) / (1000 * 60 * 60 * 24);
                totalProcessingDays += diffDays;
            }
        });
        
        const avgProcessingDays = resolvedTickets.length > 0 ? 
            totalProcessingDays / resolvedTickets.length : 0;
        
        const knowledgeCount = knowledge.length;
        const knowledgeUsage = knowledge.reduce((sum, k) => sum + (k.usage_count || 0), 0);
        
        return {
            totalTickets: filteredTickets.length,
            statusStats,
            categoryStats,
            priorityStats,
            dailyStats: dailyStats.slice(0, 30),
            avgProcessingDays,
            knowledgeCount,
            knowledgeUsage
        };
    }
};

module.exports = db;

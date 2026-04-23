const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');
const db = require('./database');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/api/tickets', (req, res) => {
  try {
    const { status, category, priority, search } = req.query;
    const filters = {};
    
    if (status) filters.status = status;
    if (category) filters.category = category;
    if (priority) filters.priority = priority;
    if (search) filters.search = search;

    const tickets = db.getTickets(filters);
    res.json({ success: true, data: tickets });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

app.get('/api/tickets/:id', (req, res) => {
  try {
    const { id } = req.params;
    const ticket = db.getTicketById(id);
    
    if (!ticket) {
      return res.status(404).json({ success: false, message: '工单不存在' });
    }

    const processingRecords = db.getProcessingRecords(id);

    res.json({ 
      success: true, 
      data: { 
        ticket, 
        processingRecords 
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

app.post('/api/tickets', (req, res) => {
  try {
    const { title, description, submitter, category, priority } = req.body;
    
    if (!title || !submitter || !category) {
      return res.status(400).json({ success: false, message: '标题、提交人和类别不能为空' });
    }

    const newTicket = db.createTicket({
      title,
      description,
      submitter,
      category,
      priority
    });

    res.status(201).json({ success: true, data: { id: newTicket.id } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

app.put('/api/tickets/:id/status', (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const validStatuses = ['pending', 'processing', 'resolved', 'closed'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: '无效的状态值' });
    }

    const result = db.updateTicketStatus(id, status);
    
    if (!result) {
      return res.status(404).json({ success: false, message: '工单不存在' });
    }

    res.json({ success: true, message: '状态更新成功' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

app.post('/api/tickets/:id/process', (req, res) => {
  try {
    const { id } = req.params;
    const { handler, process_content, cause_analysis, solution } = req.body;

    if (!handler) {
      return res.status(400).json({ success: false, message: '处理人不能为空' });
    }

    db.createProcessingRecord({
      ticket_id: id,
      handler,
      process_content,
      cause_analysis,
      solution
    });

    if (cause_analysis && solution) {
      const ticket = db.getTicketById(id);
      if (ticket) {
        const existingKnowledge = db.getKnowledgeByTicketId(id);
        
        if (!existingKnowledge) {
          db.createKnowledge({
            ticket_id: id,
            category: ticket.category || '其他',
            problem: ticket.title,
            cause_analysis,
            solution,
            tags: ticket.category || '其他'
          });
        }
      }
    }

    res.status(201).json({ success: true, message: '处理记录添加成功' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

app.get('/api/statistics', (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    
    const stats = db.getStatistics(startDate, endDate);

    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

app.get('/api/knowledge', (req, res) => {
  try {
    const { search, category, tags } = req.query;
    const filters = {};
    
    if (search) filters.search = search;
    if (category) filters.category = category;
    if (tags) filters.tags = tags;

    const knowledge = db.getKnowledge(filters);
    res.json({ success: true, data: knowledge });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

app.get('/api/knowledge/:id', (req, res) => {
  try {
    const { id } = req.params;
    
    const knowledgeItem = db.getKnowledgeById(id);
    
    if (!knowledgeItem) {
      return res.status(404).json({ success: false, message: '知识库条目不存在' });
    }

    res.json({ success: true, data: knowledgeItem });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

app.post('/api/knowledge', (req, res) => {
  try {
    const { ticket_id, category, problem, cause_analysis, solution, tags } = req.body;
    
    if (!problem) {
      return res.status(400).json({ success: false, message: '问题描述不能为空' });
    }

    const newKnowledge = db.createKnowledge({
      ticket_id,
      category,
      problem,
      cause_analysis,
      solution,
      tags
    });

    res.status(201).json({ success: true, data: { id: newKnowledge.id } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

app.get('/api/categories', (req, res) => {
  try {
    const categories = db.getCategories();
    res.json({ success: true, data: categories });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`工单系统服务已启动: http://localhost:${PORT}`);
});

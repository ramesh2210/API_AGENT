import express, { Request, Response } from 'express';
import McpToolRegistry from './McpToolRegistry';

export class McpServer {
  private app = express();

  constructor() {
    this.app.use(express.json());
    this.app.post('/tool/:name', async (req: Request, res: Response) => {
      const name = req.params.name;
      const handler = McpToolRegistry.get(name);
      if (!handler) return res.status(404).json({ error: 'tool not found' });
      try {
        const result = await handler(req.body);
        res.json({ ok: true, result });
      } catch (err: any) {
        res.status(500).json({ ok: false, error: String(err.message || err) });
      }
    });
  }

  getExpressApp() {
    return this.app;
  }
}

export default McpServer;

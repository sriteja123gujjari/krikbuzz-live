import { Router } from 'express';
import { fetchExternalMatchById, fetchExternalMatches } from '../cricket/externalApi.js';

export function createExternalRouter(): Router {
  const router = Router();

  router.get('/matches', async (req, res) => {
    try {
      const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
      const data = await fetchExternalMatches({ forceRefresh });
      res.json(data);
    } catch (err) {
      console.error('[external] Matches route error:', err);
      res.status(500).json({ error: 'Failed to load external matches.' });
    }
  });

  router.get('/matches/:id', async (req, res) => {
    try {
      const data = await fetchExternalMatchById(String(req.params.id));
      if (!data.match) {
        res.status(404).json({ error: 'External match not found.' });
        return;
      }
      res.json(data);
    } catch (err) {
      console.error('[external] Match detail route error:', err);
      res.status(500).json({ error: 'Failed to load external match.' });
    }
  });

  return router;
}

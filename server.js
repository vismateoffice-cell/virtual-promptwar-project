import express from 'express';
import path    from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 8080;

// Serve static assets from the Vite dist/ folder
app.use(express.static(path.join(__dirname, 'dist')));

// Ensure SPA routing (redirect all unmatched requests to index.html)
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`VPW Stadium Platform live on port ${PORT}`);
});

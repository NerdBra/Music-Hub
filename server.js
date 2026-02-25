import express from 'express';
import cors from 'cors';
import axios from 'axios';

const app = express();

app.use(cors());
app.use(express.json());

const SPOTIFY_CLIENT_ID = 'SEU_CLIENT_ID_AQUI';
const SPOTIFY_CLIENT_SECRET = 'SEU_CLIENT_SECRET_AQUI';

async function getSpotifyToken() {
  try {
    const params = new URLSearchParams();
    params.append('grant_type', 'client_credentials');
    
    const auth = Buffer.from(`${SPOTIFY_CLIENT_ID}:${SPOTIFY_CLIENT_SECRET}`).toString('base64');
    
    const response = await axios.post('https://accounts.spotify.com', params, {
      headers: { 
        'Authorization': `Basic ${auth}`, 
        'Content-Type': 'application/x-www-form-urlencoded' 
      },
      timeout: 5000
    });
    return response.data.access_token;
  } catch (error) {
    console.error("Erro ao obter token do Spotify:", error.message);
    return null;
  }
}

app.get('/search', async (req, res) => {
  const { q, service } = req.query;
  if (!q) return res.json([]);

  try {
    let results = [];

    // --- SPOTIFY ---
    if (service === 'spotify') {
      const token = await getSpotifyToken();
      if (!token) throw new Error("Falha na autenticação com Spotify");

      const resp = await axios.get(`https://api.spotify.com{encodeURIComponent(q)}&type=track&limit=15`, {
        headers: { 'Authorization': `Bearer ${token}` },
        timeout: 5000
      });
      
      results = resp.data.tracks.items.map(item => ({
        id: item.id,
        title: item.name,
        artist: item.artists[0]?.name || 'Artista Desconhecido',
        album: item.album.name,
        cover_url: item.album.images[0]?.url,
        file_url: item.preview_url,
        source: 'spotify'
      }));
    }

    // --- DEEZER ---
    else if (service === 'deezer') {
      const resp = await axios.get(`https://api.deezer.com{encodeURIComponent(q)}`, { timeout: 5000 });
      results = resp.data.data.map(item => ({
        id: item.id,
        title: item.title,
        artist: item.artist.name,
        album: item.album.title,
        cover_url: item.album.cover_medium,
        file_url: item.preview,
        source: 'deezer'
      }));
    } 
    
    // --- APPLE MUSIC ---
    else if (service === 'apple') {
      const resp = await axios.get(`https://itunes.apple.com{encodeURIComponent(q)}&entity=song&limit=15`, { timeout: 5000 });
      results = resp.data.results.map(item => ({
        id: item.trackId,
        title: item.trackName,
        artist: item.artistName,
        album: item.collectionName,
        cover_url: item.artworkUrl100?.replace('100x100', '400x400'),
        file_url: item.previewUrl,
        source: 'apple'
      }));
    }

    else {
      console.log(`O serviço [${service}] ainda não foi mapeado.`);
      results = [];
    }

    res.json(results);

  } catch (error) {
    console.error(`Erro no servidor (${service}):`, error.message);
    res.status(200).json([]); 
  }
});

const PORT = 3001;
app.listen(PORT, () => {
  console.log(`\x1b[32m%s\x1b[0m`, `> Backend Music Hub ONLINE em http://localhost:${PORT}`);
});

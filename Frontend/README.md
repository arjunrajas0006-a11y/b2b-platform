# Frontend

React and Vite. Needs Node 20.19 or newer. Start the backend first.

```
npm install
npm run dev
```

Open http://localhost:5174. `npm run build` creates the production files in `dist/`.
Set `VITE_API_BASE_URL` in `.env` if the API is not on `http://127.0.0.1:5055/api/v1`.

| Path | Contents |
| --- | --- |
| `src/api/client.js` | Axios client, error messages, private downloads |
| `src/config/app.js` | Platform name (also change `APP_NAME` in the backend's `config.py` and the title in `index.html`) |
| `src/config/navigation.js` | Sidebar items and who sees them |
| `src/config/resources.js` | Form fields and columns for `ResourcePage` tables, and the buttons and forms of an order |
| `src/config/materials.js`, `src/config/photos.js` | Public product groups and their photos (files in `public/products/`) |
| `src/config/join.js` | Buy and Sell steps on the home and register pages |
| `src/utils/images.js` | Photo upload and Cloudinary photo sizes |
| `src/config/portal.js`, `src/config/trade.js` | Cards and first steps on the customer and supplier home, columns of requests and orders |
| `src/components/ListPanel.jsx`, `src/hooks/useList.js` | Every list: search, status tabs, refresh, PDF, Excel, pages |
| `src/utils/exporting.js`, `src/utils/reports.js` | PDF and Excel files. An export holds every row that matches the filters, up to 5,000 |
| `src/components/`, `src/pages/` | Shared parts and screens |
| `src/styles.css` | Colours, fonts and layout. The colours are the variables at the top |
| `src/effects.css`, `src/components/effects/` | Motion and hover effects: sliding titles (`SplitTitle`), scroll reveals (`Reveal`), counting numbers, opening screen, cursor ring, back-to-top |
| `src/context/`, `src/hooks/` | Login state, notifications, data loading |

To add a simple admin table, add an entry to `resources.js`, a route in `App.jsx` and an item in `navigation.js`.

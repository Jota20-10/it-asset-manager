
# IT Asset Manager

A full-stack IT asset management application built with React,
Node.js, Express, and PostgreSQL.

## Overview

IT Asset Manager is a web application designed to help IT teams
manage technology assets, track equipment assignments, and
maintain a history of device usage and returns.

## Features

- Create, view, update, and delete IT assets.
- Search and filter equipment by name, type, and status.
- Monitor inventory statistics through a dashboard.
- Assign available equipment to employees.
- Register equipment returns.
- View assignment history.
- Retire equipment without deleting historical records.
- Prevent invalid operations through backend validations.
- Store data persistently in PostgreSQL.

## Technologies

### Frontend
- React
- JavaScript
- Vite
- CSS

### Backend
- Node.js
- Express
- REST API

### Database
- PostgreSQL

### Version Control
- Git
- GitHub

## Project Structure

```text
it-asset-manager/
├── backend/
│   ├── db.js
│   ├── server.js
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── App.jsx
│   │   ├── Assignments.jsx
│   │   ├── AssignmentHistory.jsx
│   │   └── App.css
│   └── package.json
├── .gitignore
└── README.md
```

## Main API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/health | Check API status |
| GET | /api/assets | List assets |
| POST | /api/assets | Create an asset |
| PUT | /api/assets/:id | Update an asset |
| DELETE | /api/assets/:id | Delete an asset |
| GET | /api/employees | List employees |
| GET | /api/assignments | List active assignments |
| POST | /api/assignments | Assign equipment |
| PUT | /api/assignments/:id/return | Register return |
| GET | /api/assignments/history | View assignment history |
| PUT | /api/assets/:id/retire | Retire equipment |

## Local Development

### Requirements
- Node.js and npm
- PostgreSQL
- A configured local database

### Backend

```bash
cd backend
npm install
node server.js
```

### Frontend

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

The frontend normally runs at `http://localhost:5173`
and the backend at `http://localhost:3000`.

## Business Rules

- Only available assets can be assigned.
- An asset cannot have multiple active assignments.
- Retired assets cannot be assigned or edited.
- Assets with assignment history cannot be deleted.
- Equipment returns are recorded for historical tracking.
- Database transactions protect related operations.

## Current Status

Functional local full-stack application.

The source code is available on GitHub. Public deployment
and hosted PostgreSQL configuration are not yet implemented.

## Application Screenshots

### Dashboard and IT Inventory

View inventory statistics, asset statuses,
search filters, and equipment management.

![IT Asset Manager Dashboard](docs/screenshots/dashboard.png)

### Equipment Assignments

Assign available IT assets to employees
and manage equipment returns.

![Equipment Assignments](docs/screenshots/assignments.png)

### Assignment History

Track equipment assignments, return dates,
and historical records.


![Assignment History](docs/screenshots/history.png)


## Author

Jeybing Lewis Manzanares

GitHub: https://github.com/Jota20-10
```




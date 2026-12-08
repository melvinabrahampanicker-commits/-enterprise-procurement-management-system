# Application Screenshots Guide

Place PNG or JPG screenshots of the running **Enterprise Procurement Management System (ProcureHub)** in this directory (`docs/screenshots/`) before publishing your repository to GitHub.

The root `README.md` references the filenames below so evaluators can visually inspect every role workspace without needing to boot the application first.

---

## Recommended Screenshots to Capture

| File Name | Application Route | What to Capture |
| :--- | :--- | :--- |
| `01-login.png` | `/login` | Split-screen ProcureHub Sign-In page showing the email/password form and Quick 1-Click Demo Role selector. |
| `02-requester-dashboard.png` | `/requester/dashboard` or `/requester/requisitions/:id` | Requester KPI cards, status pie chart, or a submitted requisition showing the Approval Timeline and Purchase Order & Delivery Progress card. |
| `03-approver-dashboard.png` | `/approver/dashboard` or `/approver/queue` | Department Manager approval dashboard / queue with an approval or rejection modal open. |
| `04-finance-dashboard.png` | `/finance/dashboard` | Finance Controller dashboard displaying department spending and assigned request amount-band charts. |
| `05-procurement-dashboard.png` | `/procurement/dashboard` or `/procurement/orders/:id` | Procurement Officer dashboard or Purchase Order detail page showing supplier shipment tracking and fulfilment history. |
| `06-admin-users.png` | `/admin/users` or `/admin/audit` | Administrator User & Access Management modal (showing multi-role checkboxes and Linked Supplier Company selector) or the Audit Log viewer. |
| `07-supplier-portal.png` | `/supplier/dashboard` or `/supplier/orders/:id` | Supplier Portal dashboard (7 fulfilment KPI cards + recent orders/deadlines) or an assigned PO showing Acknowledge / Dispatch Shipment / Confirm Delivered actions. |

---

## Tips for Clean Portfolio Screenshots

1. Capture at a consistent desktop viewport (e.g., `1440 × 900` at `100%` browser zoom).
2. Walk one or two sample requisitions through the full lifecycle (`DRAFT → APPROVED → ORDERED → ACKNOWLEDGED → DISPATCHED → DELIVERED`) first so charts, tables, and timelines contain realistic activity rather than all-zero states.
3. Crop out personal browser bookmark bars, OS taskbars, and unrelated desktop notifications.
4. Never include real personal emails or private passwords in screenshots — use only the seeded `@procurement.local` demo accounts.

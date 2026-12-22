import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api/client.js';
import DataTable from '../components/DataTable.jsx';
import ErrorNotice from '../components/ErrorNotice.jsx';
import Modal from '../components/Modal.jsx';
import Pagination from '../components/Pagination.jsx';
import ResourceForm from '../components/ResourceForm.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useLoad } from '../hooks/useLoad.js';
import { formatMoney, titleCase } from '../utils/format.js';

const columns = [
  { key: 'order_number', label: 'Order' }, { key: 'customer', label: 'Customer' }, { key: 'supplier', label: 'Supplier' }, { key: 'amount', label: 'Amount', type: 'money' },
  { key: 'method_label', label: 'Method' }, { key: 'reference', label: 'Reference' }, { key: 'paid_on', label: 'Paid on', type: 'day' }, { key: 'status', label: 'Status', type: 'status' },
];
const choices = {
  PENDING: [{ value: 'SUCCEEDED', label: 'Received in the bank' }, { value: 'FAILED', label: 'Not found in the bank' }],
  SUCCEEDED: [{ value: 'REFUNDED', label: 'Refunded to the customer' }],
};

export default function PaymentsPage() {
  const toast = useToast();
  const [params, setParams] = useSearchParams({ status: 'PENDING' });
  const filters = Object.fromEntries([...params].filter(([, value]) => value));
  const [deciding, setDeciding] = useState(null);
  const { data, meta, loading, error, reload } = useLoad('/payments', filters);
  const decide = async (values) => {
    await api.post(`/payments/${deciding.id}/decision`, values);
    setDeciding(null);
    toast('Payment updated');
    await reload();
  };
  return (
    <div className="page-stack">
      <div className="page-title-row"><div><h1>Payments</h1><p>Check each reported payment against the bank statement before you confirm it.</p></div></div>
      <ErrorNotice message={error} onRetry={reload} />
      <section className="panel">
        <div className="table-toolbar">
          <select aria-label="Status" value={params.get('status') || ''} onChange={(event) => setParams({ status: event.target.value })}>
            <option value="">All payments</option>
            {['PENDING', 'SUCCEEDED', 'FAILED', 'REFUNDED'].map((status) => <option key={status} value={status}>{titleCase(status)}</option>)}
          </select>
        </div>
        <DataTable rows={data} columns={columns} loading={loading} emptyText="No payments with this status"
          actions={(row) => <span className="row-buttons"><Link to={`/orders/${row.order_id}`}>Order</Link>{choices[row.status] && <button className="text-button" onClick={() => setDeciding(row)}>{row.status === 'PENDING' ? 'Check' : 'Refund'}</button>}</span>} />
        <Pagination meta={meta} onPage={(page) => setParams({ ...Object.fromEntries(params), page: String(page) })} />
      </section>
      {deciding && (
        <Modal title={`${formatMoney(deciding.amount)}, reference ${deciding.reference}`} onClose={() => setDeciding(null)}>
          <ResourceForm onSubmit={decide} onCancel={() => setDeciding(null)} submitLabel="Save" fields={[
            { name: 'status', label: 'Result', type: 'select', required: true, options: choices[deciding.status] },
            { name: 'note', label: 'Reason, if not found or refunded', type: 'textarea', maxLength: 500 },
          ]} />
        </Modal>
      )}
    </div>
  );
}

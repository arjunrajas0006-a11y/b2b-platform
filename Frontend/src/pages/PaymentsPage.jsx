import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import ListPanel from '../components/ListPanel.jsx';
import Modal from '../components/Modal.jsx';
import ResourceForm from '../components/ResourceForm.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useList } from '../hooks/useList.js';
import { formatMoney, titleCase } from '../utils/format.js';
import SplitTitle from '../components/effects/SplitTitle.jsx';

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
  const list = useList('/payments', { status: 'PENDING' });
  const [deciding, setDeciding] = useState(null);
  const decide = async (values) => {
    await api.post(`/payments/${deciding.id}/decision`, values);
    setDeciding(null);
    toast('Payment updated');
    await list.reload();
  };
  return (
    <div className="page-stack">
      <div className="page-title-row"><div><SplitTitle>Payments</SplitTitle><p>Check each reported payment against the bank statement before you confirm it.</p></div></div>
      <ListPanel list={list} title="Payments" columns={columns} tabs={['PENDING', 'SUCCEEDED', 'FAILED', 'REFUNDED'].map((status) => [status, titleCase(status)])}
        actions={(row) => <span className="row-buttons"><Link to={`/orders/${row.order_id}`}>Order</Link>{choices[row.status] && <button className="text-button" onClick={() => setDeciding(row)}>{row.status === 'PENDING' ? 'Check' : 'Refund'}</button>}</span>} />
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

import { useState } from 'react';
import { Search } from 'lucide-react';

export default function SearchForm({ label, onSearch, initial = '' }) {
  const [value, setValue] = useState(initial);
  return (
    <form className="search-form" role="search" onSubmit={(event) => { event.preventDefault(); onSearch(value.trim()); }}>
      <Search size={17} />
      <input type="search" aria-label={label} placeholder={label} value={value} onChange={(event) => setValue(event.target.value)} />
      <button type="submit">Search</button>
    </form>
  );
}

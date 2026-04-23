import type { Category } from "../types";

interface Props {
  categories: Category[];
  selected: string | null;
  onSelect: (id: string | null) => void;
  search: string;
  onSearch: (v: string) => void;
  placeholder?: string;
}

export default function CategoryPicker({ categories, selected, onSelect, search, onSearch, placeholder }: Props) {
  return (
    <aside className="sidebar">
      <input
        type="search"
        className="search"
        value={search}
        onChange={(e) => onSearch(e.target.value)}
        placeholder={placeholder ?? "Zoeken…"}
      />
      <ul className="cat-list">
        <li>
          <button
            type="button"
            className={selected === null ? "cat active" : "cat"}
            onClick={() => onSelect(null)}
          >
            Alle categorieën
          </button>
        </li>
        {categories.map((c) => (
          <li key={c.category_id}>
            <button
              type="button"
              className={selected === c.category_id ? "cat active" : "cat"}
              onClick={() => onSelect(c.category_id)}
              title={c.category_name}
            >
              {c.category_name}
            </button>
          </li>
        ))}
      </ul>
    </aside>
  );
}

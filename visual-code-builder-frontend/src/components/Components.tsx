function Components({ setComponents }) {
  return (
    <div className="flex-1 w-64">
      <h1>Components</h1>
      <button
        onClick={() =>
          setComponents((prev) => ({ ...prev, page: { type: "page" } }))
        }
      >
        Add Page
      </button>
      <button
        onClick={() =>
          setComponents((prev) => ({ ...prev, button: { type: "button" } }))
        }
      >
        Add Button
      </button>
      <button
        onClick={() =>
          setComponents((prev) => ({ ...prev, title: { type: "title" } }))
        }
      >
        Add Title
      </button>
    </div>
  );
}

export default Components;

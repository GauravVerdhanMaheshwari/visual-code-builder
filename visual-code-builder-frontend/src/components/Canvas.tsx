function Canvas({ components }) {
  return (
    <div className="flex-1">
      <h1>Canvas</h1>
      {Object.entries(components).map(([key, value]) => (
        <div key={key} className="border p-2 m-2">
          {value.type === "page" && (
            <div className="bg-blue-200 p-4">Page Component</div>
          )}
          {value.type === "button" && (
            <button className="bg-green-200 p-2">Button Component</button>
          )}
          {value.type === "title" && (
            <h2 className="text-xl font-bold">Title Component</h2>
          )}
        </div>
      ))}
    </div>
  );
}

export default Canvas;

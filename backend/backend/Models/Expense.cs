namespace backend.Models
{
	public class Expense
	{
	public int Id { get; set; }
	public string Name { get; set; } = "";
	public decimal Price { get; set; }
	public string? details { get; set; }
	public DateTime ExpenseDate { get; set; } = DateTime.UtcNow;
	public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
	}

	public class expenseDtos
	{
		public string Name { get; set; } = "";
		public decimal Price { get; set; }
		public string? details { get; set; }
		public DateTime ExpenseDate { get; set; } = DateTime.UtcNow;
	
	}
}

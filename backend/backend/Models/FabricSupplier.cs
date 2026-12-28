namespace backend.Models
{
	public class FabricSupplier
	{
		public int Id { get; set; }
		public string Name { get; set; } = "";
		public string? Address { get; set; }
		public string Phone { get; set; } = "";
		public decimal OpeningBalance { get; set; }
		public bool IsActive { get; set; } = true;
	}
}

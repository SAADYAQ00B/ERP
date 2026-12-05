namespace backend.Models
{
	public class SaleDto
	{
		public string PaymentType { get; set; } = "Cash";
		public int? PartyId { get; set; }
		public string? CustomerName { get; set; }
		public decimal Discount { get; set; }
		public decimal PaidAmount { get; set; }
		public List<SaleItemDto> Items { get; set; } = new();
	}
	public class SaleItemDto
	{
		public int FabricPurchaseItemId { get; set; }
		public decimal Quantity { get; set; }
		public decimal SaleRate { get; set; }
	}
}

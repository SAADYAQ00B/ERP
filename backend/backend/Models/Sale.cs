
namespace backend.Models
{
	public class Sale
	{
		public int Id { get; set; }
		public DateTime Date { get; set; } = DateTime.Now;
		public string PaymentType { get; set; } = "Cash";
		public int? PartyId {get;set;}
		public Parties? Party { get; set; }
		public string CustomerName { get; set; } = "";
		public decimal SubTotal{ get; set; }
		public decimal Discount { get; set; }
		public decimal TotalAmount{ get; set; }
		public decimal PaidAmount{ get; set; }
		public List<SaleItem> Items { get; set; } = new();


	}
}

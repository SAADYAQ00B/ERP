namespace backend.Models
{
	public class SaleItem
	{
	public int Id{  get; set; }
	public int SaleId{ get; set; }
	public Sale? Sale{ get; set; }
	public int FabricPurchaseItemId { get; set; }
	public FabricPurchaseItem? FabricPurchaseItem { get; set; }
	public decimal Quantity { get; set; }
	public decimal SaleRate { get; set; }
	public decimal LineTotal { get; set; }
	}
}

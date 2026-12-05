using backend.Data;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace backend.Controllers
{
[ApiController]
[Route("api/[controller]")]
	public class ReportsController : ControllerBase
	{
		private readonly appDb _context;

		public ReportsController(appDb context) 
		{
			  _context = context;
		}

		[HttpGet("stock")]
		public async Task<IActionResult> StockReport([FromQuery] int? supplierId, [FromQuery] DateTime? fromDate,
		[FromQuery] DateTime? toDate, [FromQuery] decimal lowStockLevel = 50)
		{
			try
			{
				var start = fromDate?.Date;
				var end = toDate?.Date.AddDays(1);

				var items = await _context.FabricPurchaseItems
					.AsNoTracking()
					.Where(i => (supplierId == null || i.FabricPurchase!.SupplierId == supplierId) &&
						(start == null || i.FabricPurchase!.PurcahseDate >= start) &&
						(end == null || i.FabricPurchase!.PurcahseDate < end))
					.OrderBy(i => i.FabricPurchase!.FabricName)
					.ThenBy(i => i.Colour)
					.Select(i => new
					{
						i,
						Sold = _context.SaleItems
							.Where(s => s.FabricPurchaseItemId == i.Id)
							.Sum(s => (decimal?)s.Quantity) ?? 0
					})
					.Select(x => new
					{
						x.i.Id,
						FabricName = x.i.FabricPurchase!.FabricName,
						x.i.FabricPurchase.Category,
						x.i.Colour,
						SupplierName = x.i.FabricPurchase.Supplier!.Name,
						Unit = x.i.FabricPurchase.Uom!.um,
						PurchaseDate = x.i.FabricPurchase.PurcahseDate,
						Purchased = x.i.Quantity,
						x.Sold,
						Current = x.i.Quantity - x.Sold,
						x.i.SaleRate
					})
					.ToListAsync();

				var summary = new
				{
					TotalItems = items.Count,
					OutOfStock = items.Count(x => x.Current <= 0),
					LowStock = items.Count(x => x.Current > 0 && x.Current <= lowStockLevel)
				};

				return Ok(new { summary, items });
			}
			catch (Exception)
			{
				return StatusCode(500, new { message = "Could Not Load Stock Report" });
			}
		}


		[HttpGet("sales")]

		public async Task<IActionResult> salesreports([FromQuery] DateTime? fromDate, [FromQuery] DateTime? toDate, [FromQuery] int? partyId)
		{
		try{

				var salesQuery = _context.Sales.AsNoTracking();

				if(fromDate.HasValue)
				{
					salesQuery = salesQuery.Where(s => s.Date >= fromDate.Value.Date);
				}

				if(toDate.HasValue){
					salesQuery = salesQuery.Where(s => s.Date < toDate.Value.Date.AddDays(1));
				}

				if(partyId.HasValue){
					salesQuery = salesQuery.Where(s => s.PartyId == partyId.Value);
				}

				var bills = await salesQuery
				.OrderByDescending(s => s.Id)
				.Select(s => new
				{

					s.Id,
					s.Date,
					s.CustomerName,
					s.PaymentType,
					s.SubTotal,
					s.Discount,
					s.TotalAmount,
					s.PaidAmount
				})
				.ToListAsync();

				var billIds = bills.Select(b => b.Id).ToList();

				var itemRows = await _context.SaleItems
					.AsNoTracking()
					.Where(i => billIds.Contains(i.SaleId))
					.Select(i => new
					{
						FabricName = i.FabricPurchaseItem!.FabricPurchase!.FabricName,
						i.LineTotal
					})
					.ToListAsync();

				decimal gross = bills.Sum(b => b.TotalAmount);
				decimal cashReceived = bills.Sum(b => b.PaidAmount);

				var topFabrics = itemRows
					.GroupBy(r => r.FabricName)
					.Select(g => new { FabricName = g.Key, Amount = g.Sum(x => x.LineTotal) })
					.OrderByDescending(x => x.Amount)
					.Take(5)
					.ToList();

				var billList = bills.Select(b => new
				{
					b.Id,
					BillNo = $"INV-{b.Id:D4}",
					b.Date,
					b.CustomerName,
					b.PaymentType,
					b.SubTotal,
					b.Discount,
					b.TotalAmount,
					b.PaidAmount,
					Balance = b.TotalAmount - b.PaidAmount
				}).ToList();

				var summary = new
				{
					TotalBills = bills.Count,
					GrossSales = gross,
					CashReceived = cashReceived,
					CreditSales = gross - cashReceived
				};

				return Ok(new { summary, topFabrics, bills = billList });

			} catch(Exception){ 
			return StatusCode(500, new { message = "Could Not Load Sales Report" });
			}
		}
		
	}
}

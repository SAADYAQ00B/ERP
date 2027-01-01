using System.Reflection.Metadata.Ecma335;
using backend.Data;
using backend.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace backend.Controllers
{
	[ApiController]
	[Route("api/[controller]")]
	public class PaymentController : ControllerBase
	{
		private readonly appDb _context;

		public PaymentController(appDb context)
		{
			_context = context;
		}

		[HttpPost("POST")]
		public async Task<IActionResult> addPayment([FromBody] PaymentDto dto)
		{
			try
			{
				if (dto == null) return BadRequest(new { message = "Invalid Data" });

				if (new[] { dto.PartyId, dto.SupplierId, dto.FabricSupplierId }.Count(x => x != null) != 1)
					return BadRequest(new { message = "Please Select Only One: Party, Supplier or Fabric Supplier" });

				if (dto.Amount <= 0) return BadRequest(new { message = "Amount Must Be Greater Than 0" });

				var allowedMethods = new[] { "Cash", "Cheque", "Online" };
				var method = dto.Method?.Trim();
				if (string.IsNullOrWhiteSpace(method) || !allowedMethods.Contains(method))
					return BadRequest(new { message = "Payment Method Must Be Cash, Cheque or Online" });

				if (dto.PaymentDate == default)
					return BadRequest(new { message = "Valid Payment Date Is Required" });

				var payment = new Payment
				{
					PartyId = dto.PartyId,
					SupplierId = dto.SupplierId,
					FabricSupplierId = dto.FabricSupplierId,
					Amount = dto.Amount,
					PaymentDate = dto.PaymentDate,
					Method = method,
					Reference = dto.Reference?.Trim(),
					Note = dto.Note?.Trim(),
					ProofImage = dto.ProofImage?.Trim()
				};

				if (dto.PartyId != null)
				{
					var party = await _context.Parties.FindAsync(dto.PartyId);
					if (party == null) return BadRequest(new { message = "Valid Party is Required" });
					if (!party.IsActive) return BadRequest(new { message = "Party Is Deactivated" });
					party.OpeningBalance -= dto.Amount;
					payment.BalanceAfter = party.OpeningBalance;
				}
				else if (dto.SupplierId != null)
				{
					var supplier = await _context.Suppliers.FindAsync(dto.SupplierId);
					if (supplier == null) return BadRequest(new { message = "Valid Supplier Is Required" });
					if (!supplier.IsActive) return BadRequest(new { message = "Supplier Is Deactivated" });
					supplier.OpeningBalance -= dto.Amount;
					payment.BalanceAfter = supplier.OpeningBalance;
				}
				else
				{
					var fabricSupplier = await _context.FabricSupplier.FindAsync(dto.FabricSupplierId);
					if (fabricSupplier == null) return BadRequest(new { message = "Valid Fabric Supplier Is Required" });
					if (!fabricSupplier.IsActive) return BadRequest(new { message = "Fabric Supplier Is Deactivated" });
					fabricSupplier.OpeningBalance -= dto.Amount;
					payment.BalanceAfter = fabricSupplier.OpeningBalance;
				}

				_context.Payments.Add(payment);
				await _context.SaveChangesAsync();
				return Ok(new { message = "Payment Recorded Successfully", id = payment.Id });
			}
			catch (Exception)
			{
				return StatusCode(500, new { message = "Something Went Wrong" });
			}
		}

		[HttpDelete("Reverse/{id}")]
		public async Task<IActionResult> reversePay(int id)
		{
			try
			{
				var payment = await _context.Payments.FindAsync(id);
				if (payment == null) return BadRequest(new { message = "Payment Record Not Found" });

				if (payment.PartyId != null)
				{
					var party = await _context.Parties.FindAsync(payment.PartyId);
					if (party != null) party.OpeningBalance += payment.Amount;
				}
				else if (payment.SupplierId != null)
				{
					var supplier = await _context.Suppliers.FindAsync(payment.SupplierId);
					if (supplier != null) supplier.OpeningBalance += payment.Amount;
				}
				else if (payment.FabricSupplierId != null)
				{
					var fabricSupplier = await _context.FabricSupplier.FindAsync(payment.FabricSupplierId);
					if (fabricSupplier != null) fabricSupplier.OpeningBalance += payment.Amount;
				}

				_context.Payments.Remove(payment);
				await _context.SaveChangesAsync();
				return Ok(new { message = "Payment Reversed Successfully!" });
			}
			catch (Exception)
			{
				return StatusCode(500, new { message = "Something Went Wrong" });
			}
		}

		[HttpGet("GET")]
		public async Task<IActionResult> getpayment()
		{
			try
			{
				var list = await _context.Payments.AsNoTracking()
					.OrderByDescending(p => p.Id)
					.Select(p => new
					{
						p.Id,
						p.PartyId,
						p.SupplierId,
						p.FabricSupplierId,
						Name = p.Party != null ? p.Party.Name
							: p.Supplier != null ? p.Supplier.Name
							: p.FabricSupplier != null ? p.FabricSupplier.Name : "",
						p.Amount,
						p.PaymentDate,
						p.Method,
						p.Reference,
						p.Note,
						p.ProofImage,
						p.BalanceAfter,
						PaymentType = p.PartyId != null ? "Received From Party"
							: p.FabricSupplierId != null ? "Paid To Fabric Supplier" : "Paid To Supplier"
					})
					.ToListAsync();
				return Ok(list);
			}
			catch (Exception)
			{
				return StatusCode(500, new { message = "Could Not Load Payments" });
			}
		}

		[HttpPost("Upload")]
		public async Task<IActionResult> Upload(IFormFile file, [FromServices] IWebHostEnvironment env)
		{
			if (file == null || file.Length == 0)
				return BadRequest(new { message = "No File Selected" });

			if (file.Length > 5 * 1024 * 1024)
				return BadRequest(new { message = "File Must Be Under 5 MB" });

			var allowed = new[] { ".jpg", ".jpeg", ".png", ".webp" };
			var ext = Path.GetExtension(file.FileName).ToLower();
			if (!allowed.Contains(ext))
				return BadRequest(new { message = "Only jpg, png or webp allowed" });

			var folder = Path.Combine(env.WebRootPath ?? Path.Combine(env.ContentRootPath, "wwwroot"), "uploads");
			Directory.CreateDirectory(folder);

			var fileName = Guid.NewGuid().ToString("N") + ext;
			var fullPath = Path.Combine(folder, fileName);

			using (var stream = new FileStream(fullPath, FileMode.Create))
			{
				await file.CopyToAsync(stream);
			}

			return Ok(new { fileName });
		}
	}
}

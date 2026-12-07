using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.IdentityModel.Tokens;
using ChiroPortal_Backend.Models;

namespace ChiroPortal_Backend.Services;

public class TokenService : ITokenService
{
    private readonly IConfiguration _config;

    public TokenService(IConfiguration config)
    {
        _config = config;
    }

    public string GenerateToken(User user)
    {
        var secret = Environment.GetEnvironmentVariable("JwtSecretKey")
                     ?? _config["Jwt:SecretKey"]
                     ?? throw new InvalidOperationException("JWT secret key is not configured.");

        var issuer = Environment.GetEnvironmentVariable("JwtIssuer")
                     ?? _config["Jwt:Issuer"]
                     ?? "ChiroPortalAPI";

        var audience = Environment.GetEnvironmentVariable("JwtAudience")
                       ?? _config["Jwt:Audience"]
                       ?? "ChiroPortalClient";

        var expiresInMinutes = int.TryParse(
            Environment.GetEnvironmentVariable("JwtExpiresInMinutes")
            ?? _config["Jwt:ExpiresInMinutes"], out int mins) ? mins : 60;

        var roleName = user.Role?.RoleName ?? "STAFF";

        var baseClaims = new[]
        {
            new Claim(JwtRegisteredClaimNames.Sub, user.Id.ToString()),
            new Claim(ClaimTypes.Email, user.Email),
            new Claim(ClaimTypes.Role, roleName),
            new Claim(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString())
        };

        // Permissions are what the [Authorize(Policy = "...")] attributes check.
        var permissionClaims = roleName.ToUpper() switch
        {
            "ADMIN" => new[]
            {
                new Claim("permission", "manage_appointments"),
                new Claim("permission", "manage_content"),
                new Claim("permission", "manage_users")
            },
            "STAFF" => new[]
            {
                new Claim("permission", "manage_appointments")
            },
            _ => Array.Empty<Claim>()
        };

        var claims = baseClaims.Concat(permissionClaims).ToArray();

        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(secret));
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);
        var token = new JwtSecurityToken(
            issuer: issuer,
            audience: audience,
            claims: claims,
            expires: DateTime.UtcNow.AddMinutes(expiresInMinutes),
            signingCredentials: creds
        );

        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}

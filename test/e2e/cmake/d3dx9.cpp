#include <d3d9.h>
#include <d3dx9.h>

int main()
{
    D3DXMATRIX matrix;
    D3DXMatrixIdentity(&matrix);

    return (matrix._11 == 1.0f && matrix._22 == 1.0f && matrix._33 == 1.0f && matrix._44 == 1.0f) ? 0 : 1;
}
